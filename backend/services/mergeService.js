const {
  readCarts,
  writeCarts,
  getClientNodeIds
} = require("./cartService");

function maxVersionVector(vectorA = {}, vectorB = {}) {
  const result = {};

  const allNodes = new Set([
    ...Object.keys(vectorA),
    ...Object.keys(vectorB)
  ]);

  for (const nodeId of allNodes) {
    result[nodeId] = Math.max(vectorA[nodeId] || 0, vectorB[nodeId] || 0);
  }

  return result;
}

function compareVersionVector(vectorA = {}, vectorB = {}) {
  let aGreater = false;
  let bGreater = false;

  const allNodes = new Set([
    ...Object.keys(vectorA),
    ...Object.keys(vectorB)
  ]);

  for (const nodeId of allNodes) {
    const aValue = vectorA[nodeId] || 0;
    const bValue = vectorB[nodeId] || 0;

    if (aValue > bValue) {
      aGreater = true;
    }

    if (bValue > aValue) {
      bGreater = true;
    }
  }

  if (aGreater && !bGreater) {
    return "A_AFTER_B";
  }

  if (bGreater && !aGreater) {
    return "B_AFTER_A";
  }

  if (!aGreater && !bGreater) {
    return "EQUAL";
  }

  return "CONCURRENT";
}

function mergeDeletedItems(deletedItemsA = {}, deletedItemsB = {}) {
  const result = {
    ...deletedItemsA
  };

  for (const itemId of Object.keys(deletedItemsB)) {
    const deleteA = result[itemId];
    const deleteB = deletedItemsB[itemId];

    if (!deleteA) {
      result[itemId] = deleteB;
      continue;
    }

    const compareResult = compareVersionVector(
      deleteA.versionVector,
      deleteB.versionVector
    );

    if (compareResult === "B_AFTER_A") {
      result[itemId] = deleteB;
      continue;
    }

    if (compareResult === "CONCURRENT" || compareResult === "EQUAL") {
      const timeA = new Date(deleteA.deletedAt || 0).getTime();
      const timeB = new Date(deleteB.deletedAt || 0).getTime();

      result[itemId] = {
        itemId,
        deletedBy: `${deleteA.deletedBy},${deleteB.deletedBy}`,
        deletedAt: timeB >= timeA ? deleteB.deletedAt : deleteA.deletedAt,
        versionVector: maxVersionVector(
          deleteA.versionVector,
          deleteB.versionVector
        )
      };
    }
  }

  return result;
}

function isResurrectedAfterDelete(item, deleteRecord) {
  if (!item || !deleteRecord) {
    return false;
  }

  if (!item.resurrectedAt) {
    return false;
  }

  const resurrectedTime = new Date(item.resurrectedAt).getTime();
  const deletedTime = new Date(deleteRecord.deletedAt || 0).getTime();

  return resurrectedTime > deletedTime;
}

function isDeletedBlockingItem(item, deletedItems = {}) {
  const deleteRecord = deletedItems[item.itemId];

  if (!deleteRecord) {
    return false;
  }

  if (isResurrectedAfterDelete(item, deleteRecord)) {
    return false;
  }

  const compareResult = compareVersionVector(
    deleteRecord.versionVector,
    item.versionVector
  );

  if (compareResult === "A_AFTER_B") {
    return true;
  }

  if (compareResult === "EQUAL") {
    return true;
  }

  if (compareResult === "CONCURRENT") {
    return true;
  }

  return false;
}

function getLatestItem(itemA, itemB) {
  const compareResult = compareVersionVector(
    itemA.versionVector,
    itemB.versionVector
  );

  if (compareResult === "A_AFTER_B") {
    return itemA;
  }

  if (compareResult === "B_AFTER_A") {
    return itemB;
  }

  const timeA = new Date(itemA.updatedAt || 0).getTime();
  const timeB = new Date(itemB.updatedAt || 0).getTime();

  if (timeA >= timeB) {
    return itemA;
  }

  return itemB;
}

function removeOldTombstones(resultItems, resultDeletedItems) {
  const cleanedDeletedItems = {
    ...resultDeletedItems
  };

  for (const itemId of Object.keys(resultItems)) {
    const item = resultItems[itemId];
    const deleteRecord = cleanedDeletedItems[itemId];

    if (!deleteRecord) {
      continue;
    }

    if (isResurrectedAfterDelete(item, deleteRecord)) {
      delete cleanedDeletedItems[itemId];
      continue;
    }

    const compareResult = compareVersionVector(
      item.versionVector,
      deleteRecord.versionVector
    );

    if (compareResult === "A_AFTER_B") {
      delete cleanedDeletedItems[itemId];
    }
  }

  return cleanedDeletedItems;
}

function mergeTwoCarts(cartA, cartB) {
  const resultDeletedItems = mergeDeletedItems(
    cartA.deletedItems,
    cartB.deletedItems
  );

  const resultItems = {};

  for (const itemId of Object.keys(cartA.items || {})) {
    const item = cartA.items[itemId];

    if (!isDeletedBlockingItem(item, resultDeletedItems)) {
      resultItems[item.itemId] = item;
    }
  }

  for (const itemId of Object.keys(cartB.items || {})) {
    const item = cartB.items[itemId];

    if (isDeletedBlockingItem(item, resultDeletedItems)) {
      continue;
    }

    if (resultItems[item.itemId]) {
      resultItems[item.itemId] = getLatestItem(
        resultItems[item.itemId],
        item
      );
    } else {
      resultItems[item.itemId] = item;
    }
  }

  const cleanedDeletedItems = removeOldTombstones(
    resultItems,
    resultDeletedItems
  );

  const resultVersion = maxVersionVector(
    cartA.versionVector,
    cartB.versionVector
  );

  return {
    nodeId: "server",
    sessionId: cartA.sessionId || cartB.sessionId || "U01",
    items: resultItems,
    deletedItems: cleanedDeletedItems,
    versionVector: resultVersion,
    operationLog: [
      ...(cartA.operationLog || []),
      ...(cartB.operationLog || [])
    ]
  };
}

function mergeManyCarts(cartsToMerge) {
  if (!cartsToMerge || cartsToMerge.length === 0) {
    throw new Error("Không có cart nào để merge");
  }

  let mergedCart = cartsToMerge[0];

  for (let i = 1; i < cartsToMerge.length; i++) {
    mergedCart = mergeTwoCarts(mergedCart, cartsToMerge[i]);
  }

  mergedCart.versionVector.server = (mergedCart.versionVector.server || 0) + 1;

  mergedCart.operationLog.push({
    operation: "MERGE_ALL_NODES",
    nodeId: "server",
    mergedNodes: cartsToMerge.map((cart) => cart.nodeId),
    versionVector: mergedCart.versionVector,
    timestamp: new Date().toISOString()
  });

  return {
    ...mergedCart,
    nodeId: "server"
  };
}

function mergeAllNodes() {
  const carts = readCarts();
  const clientNodeIds = getClientNodeIds();

  if (clientNodeIds.length === 0) {
    throw new Error("Không có client node nào để merge");
  }

  const cartsToMerge = clientNodeIds.map((nodeId) => carts[nodeId]);
  const mergedCart = mergeManyCarts(cartsToMerge);

  const nextCarts = {
    ...carts
  };

  nextCarts.server = {
    ...mergedCart,
    nodeId: "server"
  };

  for (const nodeId of clientNodeIds) {
    nextCarts[nodeId] = {
      ...mergedCart,
      nodeId
    };
  }

  writeCarts(nextCarts);

  return nextCarts;
}

module.exports = {
  maxVersionVector,
  compareVersionVector,
  mergeDeletedItems,
  isResurrectedAfterDelete,
  isDeletedBlockingItem,
  getLatestItem,
  removeOldTombstones,
  mergeTwoCarts,
  mergeManyCarts,
  mergeAllNodes
};