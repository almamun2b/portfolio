"use client";

import { useState } from "react";

import { deviceFont, SITE_FONTS, type TextFont } from "@/lib/rich-text/fonts";

/** Fonts that come with Windows, macOS, Linux and phones. Only the ones found on this device are offered. */
const COMMON = [
  ...["Arial", "Arial Black", "Avenir", "Avenir Next", "Bahnschrift"],
  ...["Baskerville", "Book Antiqua", "Calibri", "Cambria", "Candara"],
  ...["Cantarell", "Century Gothic", "Comic Sans MS", "Consolas", "Constantia"],
  ...["Corbel", "Courier New", "DejaVu Sans", "DejaVu Sans Mono"],
  ...["DejaVu Serif", "Didot", "Fira Code", "Fira Sans", "Franklin Gothic"],
  ...["Futura", "Garamond", "Geneva", "Georgia", "Gill Sans", "Helvetica"],
  ...["Helvetica Neue", "Hoefler Text", "Impact", "Lato", "Liberation Mono"],
  ...["Liberation Sans", "Liberation Serif", "Lucida Console"],
  ...["Lucida Grande", "Menlo", "Monaco", "Montserrat", "Nirmala UI"],
  ...["Noto Sans", "Noto Sans Bengali", "Noto Serif", "Noto Serif Bengali"],
  ...["Open Sans", "Optima", "Palatino", "Palatino Linotype", "Poppins"],
  ...["Roboto", "Segoe Print", "Segoe Script", "Segoe UI", "SolaimanLipi"],
  ...["Tahoma", "Times New Roman", "Trebuchet MS", "Ubuntu", "Ubuntu Mono"],
  ...["Verdana", "Vrinda"],
];

/** Text drawn in an installed font is wider or narrower than in each of the plain fonts behind it. */
function isInstalled(name: string, pen: CanvasRenderingContext2D) {
  const width = (font: string) => {
    pen.font = `72px ${font}`;
    return pen.measureText("mmmmmmmmmmlliWÅক খ").width;
  };
  return ["monospace", "serif"].some(
    (plain) => width(`'${name}', ${plain}`) !== width(plain),
  );
}

const toFonts = (names: string[]) =>
  names.map(deviceFont).filter((font) => font !== null);

let common: TextFont[] | null = null;
/** The common fonts this device has; looked up once, when the list is first opened. */
export function commonFonts(): TextFont[] {
  if (common) return common;
  const pen = document.createElement("canvas").getContext("2d");
  common = pen ? toFonts(COMMON.filter((name) => isInstalled(name, pen))) : [];
  return common;
}

declare global {
  interface Window {
    /** Local Font Access: Chrome and Edge on a computer, after the person allows it. */
    queryLocalFonts?: () => Promise<{ family: string }[]>;
  }
}

type AllFonts = "ask" | "loading" | "shown" | "denied" | "unsupported";
let everything: TextFont[] | null = null;

/** The fonts to choose from. Every font on the device is listed once the browser is allowed to say. */
export function useFonts() {
  const [fonts, setFonts] = useState<TextFont[]>([]);
  const [all, setAll] = useState<AllFonts>("ask");

  const showAll = async () => {
    if (!window.queryLocalFonts) {
      setAll("unsupported");
      return;
    }
    setAll("loading");
    try {
      const found = await window.queryLocalFonts();
      // An empty list is how Chrome answers when the person says no.
      if (!found.length) {
        setAll("denied");
        return;
      }
      everything = toFonts([...new Set(found.map((font) => font.family))]);
      setFonts(everything);
      setAll("shown");
    } catch {
      setAll("denied");
    }
  };

  /** Called when the list opens. */
  const load = async () => {
    setFonts(everything ?? commonFonts());
    if (everything) setAll("shown");
    else if (!window.queryLocalFonts) setAll("unsupported");
    else {
      // Allowed before: no need to ask again.
      const permission = await navigator.permissions
        .query({ name: "local-fonts" as PermissionName })
        .catch(() => null);
      if (permission?.state === "granted") await showAll();
    }
  };

  return { site: SITE_FONTS, device: fonts, all, load, showAll };
}
