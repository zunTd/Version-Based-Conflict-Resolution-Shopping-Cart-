const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "..", "data");
const NODES_FILE = path.join(DATA_DIR, "nodes.json");

const DEFAULT_NODES = ["phone", "laptop", "server"];

function normalizeNodeId(nodeId) {
  return String(nodeId || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function getNodeFilePath(nodeId) {
  return path.join(DATA_DIR, `${nodeId}-cart.json`);
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonFile(filePath, fallbackData) {
  ensureDataDir();

  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, JSON.stringify(fallbackData, null, 2), "utf-8");
    return fallbackData;
  }

  const rawData = fs.readFileSync(filePath, "utf-8");

  if (!rawData || rawData.trim() === "") {
    fs.writeFileSync(filePath, JSON.stringify(fallbackData, null, 2), "utf-8");
    return fallbackData;
  }

  return JSON.parse(rawData);
}

function writeJsonFile(filePath, data) {
  ensureDataDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
}

function readNodeIds() {
  const defaultNodes = {
    nodes: DEFAULT_NODES
  };

  const data = readJsonFile(NODES_FILE, defaultNodes);

  if (!Array.isArray(data.nodes)) {
    return DEFAULT_NODES;
  }

  const uniqueNodes = Array.from(
    new Set(data.nodes.map(normalizeNodeId).filter(Boolean))
  );

  if (!uniqueNodes.includes("server")) {
    uniqueNodes.push("server");
  }

  return uniqueNodes;
}

function writeNodeIds(nodeIds) {
  const uniqueNodes = Array.from(
    new Set(nodeIds.map(normalizeNodeId).filter(Boolean))
  );

  if (!uniqueNodes.includes("server")) {
    uniqueNodes.push("server");
  }

  writeJsonFile(NODES_FILE, {
    nodes: uniqueNodes
  });

  return uniqueNodes;
}

function createVersionVector(nodeIds) {
  const versionVector = {};

  for (const nodeId of nodeIds) {
    versionVector[nodeId] = 0;
  }

  return versionVector;
}

function createEmptyCart(nodeId, nodeIds = readNodeIds()) {
  return {
    nodeId,
    sessionId: "U01",
    items: {},
    deletedItems: {},
    versionVector: createVersionVector(nodeIds),
    operationLog: []
  };
}

function ensureNodeCartFile(nodeId) {
  const nodeIds = readNodeIds();
  const filePath = getNodeFilePath(nodeId);
  const fallbackCart = createEmptyCart(nodeId, nodeIds);

  if (!fs.existsSync(filePath)) {
    writeJsonFile(filePath, fallbackCart);
  }
}

function syncVersionVector(cart, nodeIds) {
  const currentVector = cart.versionVector || {};
  const nextVector = {};

  for (const nodeId of nodeIds) {
    nextVector[nodeId] = currentVector[nodeId] || 0;
  }

  return {
    ...cart,
    versionVector: nextVector
  };
}

function syncVersionVectorForAllNodes() {
  const nodeIds = readNodeIds();

  for (const nodeId of nodeIds) {
    const filePath = getNodeFilePath(nodeId);
    const cart = readJsonFile(filePath, createEmptyCart(nodeId, nodeIds));
    const syncedCart = syncVersionVector(cart, nodeIds);

    writeJsonFile(filePath, {
      ...syncedCart,
      nodeId
    });
  }
}

function ensureAllNodeFiles() {
  const nodeIds = readNodeIds();

  for (const nodeId of nodeIds) {
    ensureNodeCartFile(nodeId);
  }

  syncVersionVectorForAllNodes();

  return nodeIds;
}

function readNodeCart(nodeId) {
  const normalizedNodeId = normalizeNodeId(nodeId);
  const nodeIds = readNodeIds();

  if (!nodeIds.includes(normalizedNodeId)) {
    throw new Error(`Node ${normalizedNodeId} không tồn tại`);
  }

  ensureNodeCartFile(normalizedNodeId);

  const filePath = getNodeFilePath(normalizedNodeId);
  const cart = readJsonFile(
    filePath,
    createEmptyCart(normalizedNodeId, nodeIds)
  );

  return syncVersionVector(
    {
      ...cart,
      nodeId: normalizedNodeId
    },
    nodeIds
  );
}

function writeNodeCart(nodeId, cart) {
  const normalizedNodeId = normalizeNodeId(nodeId);
  const nodeIds = readNodeIds();

  if (!nodeIds.includes(normalizedNodeId)) {
    throw new Error(`Node ${normalizedNodeId} không tồn tại`);
  }

  const syncedCart = syncVersionVector(
    {
      ...cart,
      nodeId: normalizedNodeId
    },
    nodeIds
  );

  writeJsonFile(getNodeFilePath(normalizedNodeId), syncedCart);

  return syncedCart;
}

function readCarts() {
  ensureAllNodeFiles();

  const nodeIds = readNodeIds();
  const carts = {};

  for (const nodeId of nodeIds) {
    carts[nodeId] = readNodeCart(nodeId);
  }

  return carts;
}

function writeCarts(carts) {
  const nodeIds = readNodeIds();

  for (const nodeId of nodeIds) {
    if (carts[nodeId]) {
      writeNodeCart(nodeId, carts[nodeId]);
    }
  }

  return readCarts();
}

function getClientNodeIds() {
  return readNodeIds().filter((nodeId) => nodeId !== "server");
}

function getAllNodeIds() {
  return readNodeIds();
}

function increaseNodeVersion(cart, nodeId) {
  cart.versionVector[nodeId] = (cart.versionVector[nodeId] || 0) + 1;
}

function validateClientNode(nodeId) {
  const normalizedNodeId = normalizeNodeId(nodeId);

  if (normalizedNodeId === "server") {
    throw new Error("Không được thao tác trực tiếp trên server node");
  }

  const nodeIds = readNodeIds();

  if (!nodeIds.includes(normalizedNodeId)) {
    throw new Error(`Node ${normalizedNodeId} không tồn tại`);
  }

  return normalizedNodeId;
}

function addNode(nodeId) {
  const normalizedNodeId = normalizeNodeId(nodeId);

  if (!normalizedNodeId) {
    throw new Error("nodeId không được rỗng");
  }

  if (normalizedNodeId === "server") {
    throw new Error("server là node hệ thống, không thể thêm lại");
  }

  if (!/^[a-z0-9-]+$/.test(normalizedNodeId)) {
    throw new Error("nodeId chỉ được chứa chữ thường, số và dấu gạch ngang");
  }

  const nodeIds = readNodeIds();

  if (nodeIds.includes(normalizedNodeId)) {
    throw new Error(`Node ${normalizedNodeId} đã tồn tại`);
  }

  const nextNodeIds = writeNodeIds([...nodeIds, normalizedNodeId]);

  const newCart = createEmptyCart(normalizedNodeId, nextNodeIds);
  writeJsonFile(getNodeFilePath(normalizedNodeId), newCart);

  syncVersionVectorForAllNodes();

  return readCarts();
}

function addItem(nodeId, item) {
  const normalizedNodeId = validateClientNode(nodeId);
  const cart = readNodeCart(normalizedNodeId);

  increaseNodeVersion(cart, normalizedNodeId);

  const currentVersion = { ...cart.versionVector };
  const now = new Date().toISOString();

  const oldItem = cart.items[item.itemId];
  const oldDelete = cart.deletedItems[item.itemId];

  const isResurrecting = Boolean(oldDelete);

  cart.items[item.itemId] = {
    itemId: item.itemId,
    name: item.name,
    price: Number(item.price),
    quantity: Number(item.quantity),
    lastUpdatedBy: normalizedNodeId,
    versionVector: currentVersion,
    updatedAt: now,
    resurrectedAt: isResurrecting ? now : oldItem?.resurrectedAt || null,
    resurrectedFromDeleteVersion: isResurrecting
      ? oldDelete.versionVector
      : oldItem?.resurrectedFromDeleteVersion || null
  };

  delete cart.deletedItems[item.itemId];

  cart.operationLog.push({
    operation: isResurrecting ? "RESURRECT" : "ADD_OR_UPDATE",
    itemId: item.itemId,
    nodeId: normalizedNodeId,
    quantity: Number(item.quantity),
    versionVector: currentVersion,
    timestamp: now
  });

  writeNodeCart(normalizedNodeId, cart);

  return cart;
}

function updateItemQuantity(nodeId, itemId, quantity) {
  const normalizedNodeId = validateClientNode(nodeId);
  const cart = readNodeCart(normalizedNodeId);

  if (!cart.items[itemId]) {
    throw new Error(`Không tìm thấy item ${itemId} trong ${normalizedNodeId}`);
  }

  increaseNodeVersion(cart, normalizedNodeId);

  const currentVersion = { ...cart.versionVector };
  const now = new Date().toISOString();

  cart.items[itemId] = {
    ...cart.items[itemId],
    quantity: Number(quantity),
    lastUpdatedBy: normalizedNodeId,
    versionVector: currentVersion,
    updatedAt: now
  };

  cart.operationLog.push({
    operation: "UPDATE_QUANTITY",
    itemId,
    nodeId: normalizedNodeId,
    quantity: Number(quantity),
    versionVector: currentVersion,
    timestamp: now
  });

  writeNodeCart(normalizedNodeId, cart);

  return cart;
}

function deleteItem(nodeId, itemId) {
  const normalizedNodeId = validateClientNode(nodeId);
  const cart = readNodeCart(normalizedNodeId);

  increaseNodeVersion(cart, normalizedNodeId);

  const currentVersion = { ...cart.versionVector };
  const now = new Date().toISOString();

  delete cart.items[itemId];

  cart.deletedItems[itemId] = {
    itemId,
    deletedBy: normalizedNodeId,
    versionVector: currentVersion,
    deletedAt: now
  };

  cart.operationLog.push({
    operation: "DELETE",
    itemId,
    nodeId: normalizedNodeId,
    versionVector: currentVersion,
    timestamp: now
  });

  writeNodeCart(normalizedNodeId, cart);

  return cart;
}

function getAllCarts() {
  return readCarts();
}

/**
 * Reset dữ liệu nhưng giữ nguyên các node đã thêm.
 * Ví dụ: nếu đã thêm tablet, desktop thì sau reset vẫn còn tablet, desktop.
 */
function resetCarts() {
  const nodeIds = readNodeIds();
  const carts = {};

  for (const nodeId of nodeIds) {
    const emptyCart = createEmptyCart(nodeId, nodeIds);
    writeJsonFile(getNodeFilePath(nodeId), emptyCart);
    carts[nodeId] = emptyCart;
  }

  return carts;
}

/**
 * Reset toàn bộ hệ thống:
 * - Xóa các node đã thêm như tablet, desktop
 * - Chỉ giữ lại phone, laptop, server
 * - Xóa file JSON của các node phụ
 */
function resetSystemToDefaultNodes() {
  ensureDataDir();

  const currentNodeIds = readNodeIds();

  for (const nodeId of currentNodeIds) {
    if (!DEFAULT_NODES.includes(nodeId)) {
      const filePath = getNodeFilePath(nodeId);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  }

  writeNodeIds(DEFAULT_NODES);

  const carts = {};

  for (const nodeId of DEFAULT_NODES) {
    const emptyCart = createEmptyCart(nodeId, DEFAULT_NODES);
    writeJsonFile(getNodeFilePath(nodeId), emptyCart);
    carts[nodeId] = emptyCart;
  }

  return carts;
}

module.exports = {
  normalizeNodeId,
  readNodeCart,
  writeNodeCart,
  readCarts,
  writeCarts,
  getAllCarts,
  getAllNodeIds,
  getClientNodeIds,
  addNode,
  addItem,
  updateItemQuantity,
  deleteItem,
  resetCarts,
  resetSystemToDefaultNodes
};