# Distributed Shopping Cart Conflict Resolution

## 1. Project Overview

This project demonstrates version-based conflict resolution for a distributed shopping cart system.

The system simulates a user using the same shopping cart on multiple client nodes. Initially, the system includes:

- Phone Node
- Laptop Node
- Server Node

The system also supports dynamic node creation from the web interface, such as:

- Tablet Node
- Desktop Node

Each client node can add, update, or delete cart items independently. The Server Node merges all current client nodes and produces a consistent final cart.

Main concepts:

- Version Vector
- Tombstone / Deleted Items
- Conflict Resolution
- Eventual Consistency
- Dynamic Add Node
- Separate JSON storage per node
- Horizontal scalability simulation

---

## 2. Main Conflict Rules

1. If one node deletes an item and another node still has an old copy, delete wins.
2. If one node deletes item A and another node adds item B, both changes are preserved.
3. If multiple nodes update the same item, the latest update is selected.
4. If one node updates item quantity and another node deletes the same item, delete wins.
5. If an item was deleted and merged, then later added again, the item is restored.
6. New nodes added from the UI are included in the version vector and merge process.

---

## 3. System Architecture

The system uses simulated distributed nodes. Each node has its own JSON storage file.

| Node | Description |
|---|---|
| Phone Node | Simulates cart data on mobile device |
| Laptop Node | Simulates cart data on laptop device |
| Dynamic Client Node | New node added from UI, for example tablet or desktop |
| Server Node | Merges all client node states and stores final result |

Communication is implemented using REST API.

Storage is implemented using separate JSON files.

---

## 4. Project Structure

```txt
CSDLPT/
|
├── backend/
│   ├── server.js
│   ├── package.json
│   ├── services/
│   │   ├── cartService.js
│   │   └── mergeService.js
│   └── data/
│       ├── nodes.json
│       ├── phone-cart.json
│       ├── laptop-cart.json
│       ├── server-cart.json
│       └── <node>-cart.json
|
├── frontend/
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       └── api.js
|
└── README.md
```

---

## 5. How to Run

### Backend

```bash
cd backend
npm install
npm run dev
```

Backend runs at:

```txt
http://localhost:5000
```

### Frontend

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

## 6. Main API Endpoints

### Get nodes

```txt
GET /api/nodes
```

### Add new node

```txt
POST /api/nodes
```

Body:

```json
{
  "nodeId": "tablet"
}
```

### Get all carts

```txt
GET /api/carts
```

### Add or update item

```txt
POST /api/carts/:nodeId/items
```

### Update quantity

```txt
PATCH /api/carts/:nodeId/items/:itemId/quantity
```

### Delete item

```txt
DELETE /api/carts/:nodeId/items/:itemId
```

### Merge all client nodes

```txt
POST /api/merge
```

### Reset data but keep nodes

```txt
POST /api/reset
```

### Reset system to default nodes

```txt
POST /api/reset-system
```

This removes dynamic nodes and keeps only phone, laptop, and server.

---

## 7. Add Node Feature

The frontend provides an input box to add a new node, for example `tablet`.

When a new node is added:

1. Backend adds the node to `nodes.json`.
2. Backend creates a new storage file such as `tablet-cart.json`.
3. Backend updates the version vector of all nodes.
4. Frontend automatically renders the new node as a new column.
5. The server includes the new node in future merge operations.

This demonstrates horizontal scalability by adding new distributed sites.

---

## 8. Merge Algorithms

### 8.1. Merge / Sync All Nodes Algorithm

```txt
Algorithm MERGE_ALL_NODES

Input:
    List of all current client nodes

Output:
    A consistent cart state for the whole system

Begin
    carts ← readAllCarts()
    clientNodes ← getAllNodesExceptServer()

    mergedCart ← carts[clientNodes[0]]

    for each nodeId in clientNodes from the second position do
        mergedCart ← MERGE_TWO_CARTS(mergedCart, carts[nodeId])
    end for

    mergedCart.versionVector["server"] ← mergedCart.versionVector["server"] + 1
    mergedCart.nodeId ← "server"

    carts["server"] ← mergedCart

    for each nodeId in clientNodes do
        carts[nodeId] ← copy(mergedCart)
        carts[nodeId].nodeId ← nodeId
    end for

    writeAllCarts(carts)

    return carts
End
```

Explanation:

The server reads cart data from all current client nodes such as phone, laptop, tablet, or desktop. It merges the carts one by one using `MERGE_TWO_CARTS`. After the final merged cart is created, the server increases its version, saves the result to the Server Node, and synchronizes the same result back to all client nodes. This is how the system reaches eventual consistency after Merge / Sync.

### 8.2. MERGE_TWO_CARTS Algorithm

```txt
Algorithm MERGE_TWO_CARTS(cartA, cartB)

Input:
    cartA, cartB

Output:
    mergedCart

Begin
    resultDeletedItems ← mergeDeletedItems(cartA.deletedItems, cartB.deletedItems)
    resultItems ← empty map

    for each item in cartA.items do
        if item is not blocked by resultDeletedItems then
            resultItems[item.itemId] ← item
        end if
    end for

    for each item in cartB.items do
        if item is blocked by resultDeletedItems then
            skip item
        else if item.itemId exists in resultItems then
            resultItems[item.itemId] ← getLatestItem(resultItems[item.itemId], item)
        else
            resultItems[item.itemId] ← item
        end if
    end for

    resultDeletedItems ← removeOldTombstones(resultItems, resultDeletedItems)
    resultVersion ← maxVector(cartA.versionVector, cartB.versionVector)

    mergedCart ← {
        items: resultItems,
        deletedItems: resultDeletedItems,
        versionVector: resultVersion
    }

    return mergedCart
End
```

Explanation:

This algorithm merges two carts at item level. First, it combines the tombstones from both carts so deleted items are remembered. Then it checks each item. If an item is blocked by a tombstone, it is removed. If the same item exists in both carts, the system compares the version vectors and chooses the newer item. If the updates are concurrent, the system uses `updatedAt` to choose the latest update. Old tombstones are removed when an item is legally added again after deletion.


---

## 9. Demo Scenarios

### Scenario 1: Delete on one node

1. Phone adds iPhone.
2. Laptop adds iPhone.
3. Phone deletes iPhone.
4. Click Merge / Sync.

Expected result:

```txt
iPhone is removed from all nodes.
```

### Scenario 2: Delete one item and add another item

1. Phone deletes iPhone.
2. Laptop adds AirPods.
3. Click Merge / Sync.

Expected result:

```txt
iPhone is deleted.
AirPods is preserved.
```

### Scenario 3: Add a new node

1. Enter `tablet` in the Add Node box.
2. Click Add Node.
3. Tablet Node appears on the UI.
4. Tablet adds MacBook.
5. Phone adds iPhone.
6. Laptop adds AirPods.
7. Click Merge / Sync.

Expected result:

```txt
Server contains iPhone, AirPods, and MacBook.
All client nodes are synchronized.
```

### Scenario 4: Reset modes

- Reset data: clears cart data but keeps dynamic nodes.
- Reset system: removes dynamic nodes and restores only phone, laptop, and server.

---

## 10. Distributed Database Concepts

### Version Vector

Each cart stores a version vector. When a new node is added, the vector is extended.

```json
{
  "phone": 2,
  "laptop": 1,
  "tablet": 0,
  "server": 0
}
```

### Tombstone

When an item is deleted, it is stored in `deletedItems` so old item versions cannot reappear after synchronization.

### Eventual Consistency

Nodes may temporarily have different cart states. After merge, the server synchronizes the final state back to all client nodes.

### Horizontal Scalability

The system demonstrates horizontal growth by allowing new nodes to be added dynamically from the UI.

---

## 11. CAP Theorem Discussion

This system favors:

```txt
Availability + Partition Tolerance
```

Client nodes can update local cart data independently. The system may temporarily become inconsistent, but after synchronization, the merge algorithm produces a consistent final cart.
