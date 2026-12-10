"use client";

import { createContext } from "react";
import type { AssessmentActivityCategory } from "@/data/caseStudyAssessment";

export type AssessmentPreview = { overall: string; interpretation: string; dimensions: Array<{ label: string; score: number }>; categories: AssessmentActivityCategory[] };
export const EditorBlockContext = createContext<{ uploadImage: (file: File) => Promise<string | null>; assessment?: AssessmentPreview; editAssessment?: () => void }>({ uploadImage: async () => null });
