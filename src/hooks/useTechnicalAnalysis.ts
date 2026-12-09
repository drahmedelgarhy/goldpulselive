import { useState, useEffect } from 'react';
import { TechnicalAnalysis } from '../types';
import { analysisService } from '../services/analysisService';

export const useTechnicalAnalysis = () => {
  const [analyses, setAnalyses] = useState<TechnicalAnalysis[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setLoading(true);
    const data = analysisService.getAnalyses();
    setAnalyses(data);
    setLoading(false);
  }, []);

  return { analyses, loading };
};
