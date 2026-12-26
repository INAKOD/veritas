import learnedModelJson from "./learnedModel.json";
import type { TrainedMetaModel } from "./metaModel";

let activeModel: TrainedMetaModel | null = null;

/**
 * Returns the active Veritas Meta-Model.
 * Loads the persisted closed-loop weights (`learnedModel.json`) trained on
 * 400 real forensic feature vectors (validated on 100 unseen Hold-Out samples).
 */
export function getActiveTrainedModel(): TrainedMetaModel {
  if (!activeModel) {
    activeModel = learnedModelJson as unknown as TrainedMetaModel;
  }
  return activeModel;
}

export function setActiveTrainedModel(model: TrainedMetaModel): TrainedMetaModel {
  activeModel = model;
  return activeModel;
}
