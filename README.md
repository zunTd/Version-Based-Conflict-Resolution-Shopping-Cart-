# Distributed Shopping Cart Conflict Resolution

## 1. Project Overview

This project demonstrates version-based conflict resolution for a distributed shopping cart system.

The system simulates a user using the same shopping cart on two devices:

- Phone Node
- Laptop Node

Both devices can add, update, or delete cart items independently. The Server Node merges the cart states and produces a consistent final cart.

The project focuses on:

- Version Vector
- Tombstone / Deleted Items
- Conflict Resolution
- Eventual Consistency
- Distributed Cart Synchronization

---

## 2. Main Conflict Rules

The system follows these conflict resolution rules:

1. If one device deletes an item, the item is deleted after merge.
2. If one device deletes item A and another device adds item B, both changes are preserved.
3. If both devices update the same item, the latest update is selected.
4. If one device updates item quantity and another device deletes the same item, delete wins.
5. If an item was deleted and merged, then later added again, the item is restored.

---

## 3. System Architecture

The system simulates three distributed nodes:

| Node | Description |
|---|---|
| Phone Node | Simulates cart data on mobile device |
| Laptop Node | Simulates cart data on laptop device |
| Server Node | Merges cart states and stores final result |

Communication is implemented using REST API.

Storage is implemented using JSON file.

---

## 4. Tech Stack

### Backend

- Node.js
- Express.js
- JSON file storage

### Frontend

- ReactJS
- Vite
- Axios
- CSS

---

## 5. Project Structure

```txt
CSDLPT/
│
├── backend/
│   ├── server.js
│   ├── package.json
│   ├── services/
│   │   ├── cartService.js
│   │   └── mergeService.js
│   └── data/
│       └── carts.json
│
├── frontend/
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       └── api.js
│
└── README.md
```

---

## 6. How to Run

### Step 1: Run Backend

Open terminal in the backend folder:

```bash
cd backend
npm install
npm run dev
```

Backend runs at:

```txt
http://localhost:5000
```

Test API:

```txt
http://localhost:5000/api/carts
```

---

### Step 2: Run Frontend

Open another terminal in the frontend folder:

```bash
cd frontend
npm install
npm install axios
npm run dev
```

Frontend runs at:

```txt
http://localhost:5173
```

---

## 7. Main API Endpoints

### Get all carts

```txt
GET /api/carts
```

### Add or update item

```txt
POST /api/carts/:nodeId/items
```

Example body:

```json
{
  "itemId": "P01",
  "name": "iPhone 15",
  "price": 20000000,
  "quantity": 1
}
```

### Update quantity

```txt
PATCH /api/carts/:nodeId/items/:itemId/quantity
```

Example body:

```json
{
  "quantity": 3
}
```

### Delete item

```txt
DELETE /api/carts/:nodeId/items/:itemId
```

### Merge carts

```txt
POST /api/merge
```

### Reset demo

```txt
POST /api/reset
```

---

## 8. Demo Scenarios

### Scenario 1: Delete on one device

Steps:

1. Phone adds iPhone.
2. Laptop adds iPhone.
3. Phone deletes iPhone.
4. Click Merge / Sync.

Expected result:

```txt
iPhone is removed from Phone, Laptop, and Server.
```

---

### Scenario 2: Delete one item and add another item

Steps:

1. Phone adds iPhone.
2. Laptop adds MacBook.
3. Phone deletes iPhone.
4. Laptop keeps MacBook.
5. Click Merge / Sync.

Expected result:

```txt
iPhone is deleted.
MacBook is preserved.
```

---

### Scenario 3: Update same item on both devices

Steps:

1. Phone adds iPhone quantity = 1.
2. Laptop adds iPhone quantity = 1.
3. Phone updates iPhone quantity = 2.
4. Laptop updates iPhone quantity = 5.
5. Click Merge / Sync.

Expected result:

```txt
The latest update is selected.
```

---

### Scenario 4: Update and delete same item

Steps:

1. Phone updates iPhone quantity.
2. Laptop deletes iPhone.
3. Click Merge / Sync.

Expected result:

```txt
Delete wins. iPhone is removed.
```

---

### Scenario 5: Add item again after delete

Steps:

1. Phone deletes iPhone.
2. Laptop deletes MacBook.
3. Click Merge / Sync.
4. Phone adds MacBook again.
5. Laptop adds iPhone again.
6. Click Merge / Sync.

Expected result:

```txt
iPhone and MacBook are restored.
Old tombstones are removed.
```

---

## 9. Distributed Database Concepts

### Version Vector

Each cart stores a version vector:

```json
{
  "phone": 2,
  "laptop": 1,
  "server": 0
}
```

This helps the system compare updates from different nodes.

---

### Tombstone

When an item is deleted, it is not only removed from `items`, but also stored in `deletedItems`.

This prevents old item versions from appearing again after synchronization.

---

### Eventual Consistency

The system does not guarantee immediate consistency between devices. Phone and Laptop may temporarily have different cart states.

After merge, all nodes become consistent again.

---

## 10. CAP Theorem Discussion

This system favors:

```txt
Availability + Partition Tolerance
```

During network delay or partition, Phone and Laptop can still update their local carts independently.

The system may temporarily become inconsistent, but after synchronization, the merge algorithm produces a consistent final cart.

This is an example of eventual consistency.
