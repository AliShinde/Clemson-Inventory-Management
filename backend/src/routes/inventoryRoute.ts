import express from "express";

import { inventoryController } from "../controllers/inventoryController";

const router = express.Router();

router.get("/inventoryDisplay", inventoryController.getAllItems);
router.get("/inventoryOptions", inventoryController.getOptions);
router.patch("/inventoryUpdate", inventoryController.updateInventory);
router.patch("/inventoryStockLevel", inventoryController.updateStockLevel);
router.post("/inventoryCreate", inventoryController.createItem);
router.delete("/inventoryDelete", inventoryController.deleteInventory);
router.post("/runReport", inventoryController.runReport);

export default router;
