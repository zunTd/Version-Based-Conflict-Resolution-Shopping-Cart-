const express = require("express");
const cors = require("cors");

const {
  getAllCarts,
  addItem,
  updateItemQuantity,
  deleteItem,
  resetCarts
} = require("./services/cartService");

const {
  mergePhoneAndLaptop,
  compareVersionVector
} = require("./services/mergeService");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

/**
 * API kiểm tra backend còn chạy hay không.
 */
app.get("/", (req, res) => {
  res.json({
    message: "Distributed Shopping Cart Backend is running"
  });
});

/**
 * Lấy trạng thái toàn bộ các node:
 * - phone
 * - laptop
 * - server
 */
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

/**
 * Thêm sản phẩm vào một node.
 *
 * nodeId có thể là:
 * - phone
 * - laptop
 *
 * Body ví dụ:
 * {
 *   "itemId": "P01",
 *   "name": "iPhone 15",
 *   "price": 20000000,
 *   "quantity": 1
 * }
 */
app.post("/api/carts/:nodeId/items", (req, res) => {
  try {
    const { nodeId } = req.params;

    if (!["phone", "laptop"].includes(nodeId)) {
      return res.status(400).json({
        success: false,
        message: "nodeId chỉ được là phone hoặc laptop"
      });
    }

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
      message: `Đã thêm ${name} vào ${nodeId}`,
      data: updatedCart
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Cập nhật số lượng sản phẩm.
 *
 * Ví dụ:
 * PATCH /api/carts/phone/items/P01/quantity
 *
 * Body:
 * {
 *   "quantity": 3
 * }
 */
app.patch("/api/carts/:nodeId/items/:itemId/quantity", (req, res) => {
  try {
    const { nodeId, itemId } = req.params;
    const { quantity } = req.body;

    if (!["phone", "laptop"].includes(nodeId)) {
      return res.status(400).json({
        success: false,
        message: "nodeId chỉ được là phone hoặc laptop"
      });
    }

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
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Xóa sản phẩm khỏi một node.
 *
 * Ví dụ:
 * DELETE /api/carts/phone/items/P01
 */
app.delete("/api/carts/:nodeId/items/:itemId", (req, res) => {
  try {
    const { nodeId, itemId } = req.params;

    if (!["phone", "laptop"].includes(nodeId)) {
      return res.status(400).json({
        success: false,
        message: "nodeId chỉ được là phone hoặc laptop"
      });
    }

    const updatedCart = deleteItem(nodeId, itemId);

    res.json({
      success: true,
      message: `Đã xóa item ${itemId} khỏi ${nodeId}`,
      data: updatedCart
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

/**
 * Merge giỏ hàng phone và laptop.
 */
app.post("/api/merge", (req, res) => {
  try {
    const carts = mergePhoneAndLaptop();

    res.json({
      success: true,
      message: "Đã merge phone cart và laptop cart thành công",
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
 * Reset demo.
 */
app.post("/api/reset", (req, res) => {
  try {
    const carts = resetCarts();

    res.json({
      success: true,
      message: "Đã reset dữ liệu demo",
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
 * API demo tự động tình huống divergent cart.
 *
 * Kịch bản:
 * 1. Reset dữ liệu.
 * 2. Phone thêm iPhone.
 * 3. Laptop thêm AirPods.
 * 4. Merge.
 *
 * Kết quả mong muốn:
 * server cart có cả iPhone và AirPods.
 */
app.post("/api/demo/add-conflict", (req, res) => {
  try {
    resetCarts();

    addItem("phone", {
      itemId: "P01",
      name: "iPhone 15",
      price: 20000000,
      quantity: 1
    });

    addItem("laptop", {
      itemId: "P02",
      name: "AirPods Pro",
      price: 5000000,
      quantity: 1
    });

    const carts = mergePhoneAndLaptop();

    res.json({
      success: true,
      message: "Demo add conflict thành công: phone và laptop thêm item khác nhau, sau đó merge.",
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
 * API demo tự động tình huống delete thắng add cũ.
 *
 * Kịch bản:
 * 1. Reset.
 * 2. Phone thêm iPhone.
 * 3. Laptop thêm iPhone.
 * 4. Phone xóa iPhone.
 * 5. Laptop vẫn giữ iPhone do chưa biết phone đã xóa.
 * 6. Merge.
 *
 * Kết quả mong muốn:
 * server cart không còn iPhone.
 */
app.post("/api/demo/delete-wins", (req, res) => {
  try {
    resetCarts();

    addItem("phone", {
      itemId: "P01",
      name: "iPhone 15",
      price: 20000000,
      quantity: 1
    });

    addItem("laptop", {
      itemId: "P01",
      name: "iPhone 15",
      price: 20000000,
      quantity: 1
    });

    deleteItem("phone", "P01");

    const carts = mergePhoneAndLaptop();

    res.json({
      success: true,
      message: "Demo delete-wins thành công: item đã xóa không xuất hiện lại sau khi merge.",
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
 * API test so sánh version vector.
 */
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