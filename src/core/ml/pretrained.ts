import { augmentDataset } from "./datasetStore";
import {
  getDefaultTrainingDataset,
  trainVeritasMetaModel,
  type TrainedMetaModel,
} from "./metaModel";

let activeModel: TrainedMetaModel | null = null;

/**
 * Returns the active pre-trained Veritas Meta-Model.
 * On cold start, automatically trains on a 160-sample balanced & augmented dataset
 * (32 base + 128 augmented variants, 400 epochs) so inference is immediately ready.
 */
export function getActiveTrainedModel(): TrainedMetaModel {
  if (!activeModel) {
    const base = getDefaultTrainingDataset();
    const augmented = augmentDataset(base, 4); // 32 + 128 = 160 samples
    const trained = trainVeritasMetaModel([...base, ...augmented], {
      epochs: 400,
      learningRate: 0.35,
      l2Lambda: 0.01,
    });
    activeModel = {
      ...trained,
      version: "veritas-meta-v5.0-pretrained",
    };
  }
  return activeModel;
}

export function setActiveTrainedModel(model: TrainedMetaModel): TrainedMetaModel {
  activeModel = model;
  return activeModel;
}
