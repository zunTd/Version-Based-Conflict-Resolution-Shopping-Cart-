const { readCarts, writeCarts } = require("./cartService");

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

/**
 * Gộp tombstone của 2 node.
 */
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

/**
 * Kiểm tra item có phải là item được thêm lại sau khi bị xóa không.
 *
 * Nếu resurrectedAt > deletedAt:
 * - ADD này là thao tác khôi phục item.
 * - Tombstone cũ không được xóa item này nữa.
 */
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

/**
 * Kiểm tra DELETE có chặn item này không.
 *
 * Quy tắc:
 *
 * 1. Nếu không có tombstone:
 *    => item được giữ.
 *
 * 2. Nếu item là sản phẩm được thêm lại sau tombstone:
 *    => item được giữ.
 *
 * 3. Nếu DELETE mới hơn item:
 *    => item bị xóa.
 *
 * 4. Nếu DELETE concurrent với UPDATE:
 *    => DELETE thắng.
 *
 * 5. Nếu item mới hơn DELETE nhưng không phải resurrect:
 *    => item được giữ.
 */
function isDeletedBlockingItem(item, deletedItems = {}) {
  const deleteRecord = deletedItems[item.itemId];

  if (!deleteRecord) {
    return false;
  }

  /**
   * Đây là đoạn sửa lỗi chính:
   * Nếu user đã merge xóa xong rồi thêm lại sản phẩm,
   * item sẽ có resurrectedAt mới hơn deletedAt.
   * Khi đó không được để tombstone cũ xóa item nữa.
   */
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

/**
 * Nếu cùng một item tồn tại ở cả 2 node:
 * - Nếu xác định được version mới hơn, lấy bản mới hơn.
 * - Nếu concurrent, lấy updatedAt mới hơn.
 */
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

/**
 * Dọn tombstone cũ.
 *
 * Nếu item đã được thêm lại sau khi xóa,
 * tombstone cũ phải bị loại khỏi deletedItems,
 * nếu không lần merge sau nó lại tiếp tục xóa item.
 */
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

/**
 * Thuật toán merge chính.
 */
function mergeTwoCarts(cartA, cartB) {
  const resultDeletedItems = mergeDeletedItems(
    cartA.deletedItems,
    cartB.deletedItems
  );

  const resultItems = {};

  for (const itemId of Object.keys(cartA.items)) {
    const item = cartA.items[itemId];

    if (!isDeletedBlockingItem(item, resultDeletedItems)) {
      resultItems[item.itemId] = item;
    }
  }

  for (const itemId of Object.keys(cartB.items)) {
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

  resultVersion.server = (resultVersion.server || 0) + 1;

  return {
    nodeId: "server",
    sessionId: cartA.sessionId,
    items: resultItems,
    deletedItems: cleanedDeletedItems,
    versionVector: resultVersion,
    operationLog: [
      ...cartA.operationLog,
      ...cartB.operationLog,
      {
        operation: "MERGE",
        fromNodes: [cartA.nodeId, cartB.nodeId],
        nodeId: "server",
        versionVector: resultVersion,
        timestamp: new Date().toISOString()
      }
    ]
  };
}

/**
 * Merge phone và laptop vào server,
 * sau đó đồng bộ kết quả về cả phone và laptop.
 */
function mergePhoneAndLaptop() {
  const carts = readCarts();

  const phoneCart = carts.phone;
  const laptopCart = carts.laptop;

  const mergedCart = mergeTwoCarts(phoneCart, laptopCart);

  carts.server = {
    ...mergedCart,
    nodeId: "server"
  };

  carts.phone = {
    ...mergedCart,
    nodeId: "phone"
  };

  carts.laptop = {
    ...mergedCart,
    nodeId: "laptop"
  };

  writeCarts(carts);

  return carts;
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
  mergePhoneAndLaptop
};