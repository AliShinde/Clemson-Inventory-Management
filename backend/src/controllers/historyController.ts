import { Request, Response } from "express";
import { historyService } from "../services/historyService";

export const historyController = {
	async getAllHistory(req: Request, res: Response) {
		try {
			const items = await historyService.getAllHistory();
			res.status(200).json({
				success: true,
				items: items,
			});
		} catch (e: any) {
			res.status(500).json({
				success: false,
			});
		}
	},
};
