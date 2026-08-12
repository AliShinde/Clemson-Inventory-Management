import express from "express";

import { inventoryController } from "../controllers/inventoryController";

const router = express.Router();

router.get("/inventoryDisplay", inventoryController.getAllItems);
router.patch("/inventoryUpdate", inventoryController.updateInventory);
router.post("/inventoryCreate", inventoryController.createItem);
router.delete("/inventoryDelete", inventoryController.deleteInventory);
router.post("/runReport", inventoryController.runReport);

export default router;
