import { IResultType, IPrediction, IPredictionConfig } from "./domain/types";

export interface PredictionService {
    savePrediction(prediction: IPrediction): Promise<void>;
    getPredictionConfigs(): Promise<IPredictionConfig[]>;
    getResultTypes(): Promise<IResultType[]>;
}