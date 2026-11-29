import { useCallback, useEffect, useState } from "react";
import {
  askLifeTrace,
  checkOnDeviceAvailability,
  classifyMemoryWithAI,
  initializeLocalModel,
  summarizeMemoryWithAI,
  synthesizeMemoriesWithAI,
} from "./hybridAi.service";
import type {
  AIAnalysisResult,
  AIRunMode,
  DeviceModelStatus,
  Memory,
} from "../shared/types";
import { getErrorMessage } from "../shared/utils/errors";

const INITIAL_STATUS: DeviceModelStatus = {
  availability: "unsupported",
  downloadProgress: null,
  isDownloading: false,
  isReady: false,
  checkedAt: 0,
  details: "Vérification de Gemini Nano dans Chrome...",
};

export function useHybridAI() {
  const [deviceStatus, setDeviceStatus] =
    useState<DeviceModelStatus>(INITIAL_STATUS);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [preparingModel, setPreparingModel] = useState(false);
  const [prepareError, setPrepareError] = useState("");

  const refreshDeviceStatus = useCallback(async () => {
    setCheckingStatus(true);
    try {
      const status = await checkOnDeviceAvailability();
      setDeviceStatus(status);
      return status;
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkOnDeviceAvailability()
      .then((status) => {
        if (active) {
          setDeviceStatus(status);
        }
      })
      .finally(() => {
        if (active) {
          setCheckingStatus(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const prepareDeviceModel = useCallback(async () => {
    if (preparingModel) return deviceStatus;

    setPreparingModel(true);
    setPrepareError("");
    setDeviceStatus((prev) => ({
      ...prev,
      isDownloading: true,
      downloadProgress: 0,
      details: "Initialisation de Gemini Nano dans Chrome...",
    }));

    try {
      const nextStatus = await initializeLocalModel((progress) => {
        setDeviceStatus((prev) => ({
          ...prev,
          availability: "downloading",
          isDownloading: true,
          downloadProgress: progress,
          details: `Téléchargement du modèle local Chrome : ${Math.round(progress * 100)}%`,
        }));
      });

      setDeviceStatus(nextStatus);
      return nextStatus;
    } catch (err) {
      const msg = getErrorMessage(err);
      setPrepareError(
        `Modèle local non activé (${msg}). Le fallback Cloud Gemini reste disponible.`
      );
      const refreshed = await refreshDeviceStatus();
      return refreshed;
    } finally {
      setPreparingModel(false);
    }
  }, [deviceStatus, preparingModel, refreshDeviceStatus]);

  const runQuestion = useCallback(
    async (
      prompt: string,
      options?: { memories?: Memory[]; mode?: AIRunMode }
    ): Promise<AIAnalysisResult> => {
      return askLifeTrace(prompt, options);
    },
    []
  );

  const runSummary = useCallback(
    async (memory: Memory, mode: AIRunMode = "prefer_on_device") => {
      return summarizeMemoryWithAI(memory, mode);
    },
    []
  );

  const runClassification = useCallback(
    async (memory: Memory, mode: AIRunMode = "prefer_on_device") => {
      return classifyMemoryWithAI(memory, mode);
    },
    []
  );

  const runSynthesis = useCallback(
    async (
      memories: Memory[],
      topic?: string,
      mode: AIRunMode = "prefer_in_cloud"
    ) => {
      return synthesizeMemoriesWithAI(memories, topic, mode);
    },
    []
  );

  return {
    deviceStatus,
    checkingStatus,
    preparingModel,
    prepareError,
    refreshDeviceStatus,
    prepareDeviceModel,
    runQuestion,
    runSummary,
    runClassification,
    runSynthesis,
  };
}
