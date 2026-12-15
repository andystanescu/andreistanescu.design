"use client";

import { forwardRef, type InputHTMLAttributes } from "react";
import styles from "./FileUploadInput.module.css";

/** Shared native upload control. The surrounding form owns persistence. */
export const FileUploadInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { visuallyHidden?: boolean }>(function FileUploadInput({ className = "", visuallyHidden = false, ...props }, ref) {
  return <input {...props} ref={ref} type="file" className={`${styles.input} ${visuallyHidden ? styles.visuallyHidden : ""} ${className}`.trim()} />;
});
