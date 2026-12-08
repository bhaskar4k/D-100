import { Router } from "express";
import { DatasetHistoryController } from "../controller/DatasetHistoryController";
import { JwtMiddleWare } from "../middleware/JwtMiddleWare";

const DatasetHistoryRouter = Router();

DatasetHistoryRouter.use(JwtMiddleWare);

DatasetHistoryRouter.get(
    "/GetColumnHistory",
    DatasetHistoryController.GetColumnHistory
);

export default DatasetHistoryRouter;
