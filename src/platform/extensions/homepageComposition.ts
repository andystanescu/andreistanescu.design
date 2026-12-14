import { createElement, type ComponentType } from "react";
import { installedExtensions } from "./installed";
import { ExtensionPublicSection } from "./ExtensionPublicSection";
import { publicPageSectionKeys } from "./publicSections";

function componentsFor(page: "homepage" | "about"): Record<string, ComponentType> {
  return Object.fromEntries(Object.entries(publicPageSectionKeys(installedExtensions, page)).map(([key, section]) => [key, () => createElement(ExtensionPublicSection, { section })]));
}

export function getExtensionHomepageComponents(): Record<string, ComponentType> { return componentsFor("homepage"); }
export function getExtensionAboutComponents(): Record<string, ComponentType> {
  return componentsFor("about");
}
