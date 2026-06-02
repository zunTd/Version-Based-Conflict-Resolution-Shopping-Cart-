const express = require("express");
const cors = require("cors");

const {
  getAllCarts,
  getAllNodeIds,
  getClientNodeIds,
  addNode,
  addItem,
  updateItemQuantity,
  deleteItem,
  resetCarts,
  resetSystemToDefaultNodes
} = require("./services/cartService");

const {
  mergeAllNodes,
  compareVersionVector
} = require("./services/mergeService");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "Distributed Shopping Cart Backend is running"
  });
});

app.get("/api/nodes", (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        nodes: getAllNodeIds(),
        clientNodes: getClientNodeIds()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.post("/api/nodes", (req, res) => {
  try {
    const { nodeId } = req.body;

    const carts = addNode(nodeId);

    res.json({
      success: true,
      message: `Đã thêm node ${nodeId}`,
      data: carts
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

app.get("/api/carts", (req, res) => {
  try {
    const carts = getAllCarts();

    res.json({
      success: true,
      data: carts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.post("/api/carts/:nodeId/items", (req, res) => {
  try {
    const { nodeId } = req.params;
    const { itemId, name, price, quantity } = req.body;

    if (!itemId || !name || price === undefined || quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: "Thiếu itemId, name, price hoặc quantity"
      });
    }

    const updatedCart = addItem(nodeId, {
      itemId,
      name,
      price,
      quantity
    });

    res.json({
      success: true,
      message: `Đã thêm/cập nhật ${name} vào ${nodeId}`,
      data: updatedCart
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

app.patch("/api/carts/:nodeId/items/:itemId/quantity", (req, res) => {
  try {
    const { nodeId, itemId } = req.params;
    const { quantity } = req.body;

    if (quantity === undefined || Number(quantity) < 1) {
      return res.status(400).json({
        success: false,
        message: "quantity phải >= 1"
      });
    }

    const updatedCart = updateItemQuantity(nodeId, itemId, Number(quantity));

    res.json({
      success: true,
      message: `Đã cập nhật số lượng item ${itemId} trên ${nodeId}`,
      data: updatedCart
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

app.delete("/api/carts/:nodeId/items/:itemId", (req, res) => {
  try {
    const { nodeId, itemId } = req.params;

    const updatedCart = deleteItem(nodeId, itemId);

    res.json({
      success: true,
      message: `Đã xóa item ${itemId} khỏi ${nodeId}`,
      data: updatedCart
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
});

app.post("/api/merge", (req, res) => {
  try {
    const carts = mergeAllNodes();

    res.json({
      success: true,
      message: "Đã merge tất cả client node vào server thành công",
      data: carts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Reset dữ liệu, giữ nguyên các node đã thêm.
 */
app.post("/api/reset", (req, res) => {
  try {
    const carts = resetCarts();

    res.json({
      success: true,
      message: "Đã reset dữ liệu demo, giữ nguyên danh sách node",
      data: carts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Reset toàn bộ hệ thống về node mặc định.
 * Xóa các node đã thêm như tablet, desktop.
 */
app.post("/api/reset-system", (req, res) => {
  try {
    const carts = resetSystemToDefaultNodes();

    res.json({
      success: true,
      message: "Đã reset toàn bộ hệ thống về phone, laptop, server",
      data: carts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.post("/api/version/compare", (req, res) => {
  try {
    const { vectorA, vectorB } = req.body;

    const result = compareVersionVector(vectorA, vectorB);

    res.json({
      success: true,
      result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`Backend is running at http://localhost:${PORT}`);
});