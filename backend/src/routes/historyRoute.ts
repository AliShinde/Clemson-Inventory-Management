import express from "express";

import { historyController } from "../controllers/historyController";

const router = express.Router();

router.get("/historyDisplay", historyController.getAllHistory);

export default router;
