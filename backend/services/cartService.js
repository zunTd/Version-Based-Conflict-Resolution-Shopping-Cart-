const fs = require("fs");
const path = require("path");

const DATA_PATH = path.join(__dirname, "..", "data", "carts.json");

function readCarts() {
  const rawData = fs.readFileSync(DATA_PATH, "utf-8");

  if (!rawData || rawData.trim() === "") {
    throw new Error("carts.json đang rỗng");
  }

  return JSON.parse(rawData);
}

function writeCarts(carts) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(carts, null, 2), "utf-8");
}

function increaseNodeVersion(cart, nodeId) {
  cart.versionVector[nodeId] = (cart.versionVector[nodeId] || 0) + 1;
}

/**
 * Thêm mới hoặc cập nhật sản phẩm.
 *
 * Điểm quan trọng:
 * Nếu item đang nằm trong deletedItems của node này,
 * nghĩa là user đang thêm lại sản phẩm đã từng bị xóa.
 * Khi đó ta đánh dấu resurrectedAt để merge biết rằng:
 * ADD này mới hơn tombstone cũ.
 */
function addItem(nodeId, item) {
  const carts = readCarts();

  if (!carts[nodeId]) {
    throw new Error("Node không tồn tại");
  }

  const cart = carts[nodeId];

  increaseNodeVersion(cart, nodeId);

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
    lastUpdatedBy: nodeId,
    versionVector: currentVersion,
    updatedAt: now,

    /**
     * Nếu sản phẩm được thêm lại sau khi đã bị xóa,
     * resurrectedAt sẽ giúp merge xóa tombstone cũ.
     */
    resurrectedAt: isResurrecting
      ? now
      : oldItem?.resurrectedAt || null,

    resurrectedFromDeleteVersion: isResurrecting
      ? oldDelete.versionVector
      : oldItem?.resurrectedFromDeleteVersion || null
  };

  /**
   * Xóa tombstone trên node hiện tại.
   * Tombstone ở node khác sẽ được xử lý khi merge.
   */
  delete cart.deletedItems[item.itemId];

  cart.operationLog.push({
    operation: isResurrecting ? "RESURRECT" : "ADD_OR_UPDATE",
    itemId: item.itemId,
    nodeId,
    quantity: Number(item.quantity),
    versionVector: currentVersion,
    timestamp: now
  });

  writeCarts(carts);

  return cart;
}

/**
 * Chỉnh số lượng sản phẩm.
 *
 * Nếu một bên chỉnh số lượng, một bên xóa cùng item,
 * merge vẫn cho DELETE thắng, vì đây không phải là thêm lại sau tombstone.
 */
function updateItemQuantity(nodeId, itemId, quantity) {
  const carts = readCarts();

  if (!carts[nodeId]) {
    throw new Error("Node không tồn tại");
  }

  const cart = carts[nodeId];

  if (!cart.items[itemId]) {
    throw new Error(`Không tìm thấy item ${itemId} trong ${nodeId}`);
  }

  increaseNodeVersion(cart, nodeId);

  const currentVersion = { ...cart.versionVector };
  const now = new Date().toISOString();

  cart.items[itemId] = {
    ...cart.items[itemId],
    quantity: Number(quantity),
    lastUpdatedBy: nodeId,
    versionVector: currentVersion,
    updatedAt: now
  };

  cart.operationLog.push({
    operation: "UPDATE_QUANTITY",
    itemId,
    nodeId,
    quantity: Number(quantity),
    versionVector: currentVersion,
    timestamp: now
  });

  writeCarts(carts);

  return cart;
}

/**
 * Xóa sản phẩm.
 *
 * Khi xóa:
 * - Xóa khỏi items.
 * - Ghi vào deletedItems.
 */
function deleteItem(nodeId, itemId) {
  const carts = readCarts();

  if (!carts[nodeId]) {
    throw new Error("Node không tồn tại");
  }

  const cart = carts[nodeId];

  increaseNodeVersion(cart, nodeId);

  const currentVersion = { ...cart.versionVector };
  const now = new Date().toISOString();

  delete cart.items[itemId];

  cart.deletedItems[itemId] = {
    itemId,
    deletedBy: nodeId,
    versionVector: currentVersion,
    deletedAt: now
  };

  cart.operationLog.push({
    operation: "DELETE",
    itemId,
    nodeId,
    versionVector: currentVersion,
    timestamp: now
  });

  writeCarts(carts);

  return cart;
}

function getAllCarts() {
  return readCarts();
}

function resetCarts() {
  const initialData = {
    phone: {
      nodeId: "phone",
      sessionId: "U01",
      items: {},
      deletedItems: {},
      versionVector: {
        phone: 0,
        laptop: 0,
        server: 0
      },
      operationLog: []
    },
    laptop: {
      nodeId: "laptop",
      sessionId: "U01",
      items: {},
      deletedItems: {},
      versionVector: {
        phone: 0,
        laptop: 0,
        server: 0
      },
      operationLog: []
    },
    server: {
      nodeId: "server",
      sessionId: "U01",
      items: {},
      deletedItems: {},
      versionVector: {
        phone: 0,
        laptop: 0,
        server: 0
      },
      operationLog: []
    }
  };

  writeCarts(initialData);

  return initialData;
}

module.exports = {
  readCarts,
  writeCarts,
  getAllCarts,
  addItem,
  updateItemQuantity,
  deleteItem,
  resetCarts
};