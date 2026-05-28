import { historyModel } from "../models/historyModel";

export const historyService = {
	async getAllHistory() {
		try {
			const items = await historyModel.findAll();
			return items;
		} catch (error: any) {
			throw new Error(error);
		}
	},
};
