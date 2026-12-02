/** How a button is drawn: bare text, an outline, or filled. */
export type TButtonStyle = "text" | "outline" | "fill";

/** Which palette color a button takes. */
export type TButtonColor = "plain" | "primary" | "secondary" | "failure" | "warning" | "success";

export type TButtonSize = "normal" | "small";

/** The native button type. */
export type TButtonType = "button" | "submit" | "reset";

/** A single-line input of a given type, or the multi-line editor. */
export type TInputType = "text" | "password" | "email" | "number" | "editor";

/** Where a tip shows, around the element it describes. */
export type TTipPosition = "top" | "bottom" | "left" | "right" | "topleft" | "topright" | "bottomleft" | "bottomright";

/** What the clip detail is for: saving a new clip, changing one, or reading it. */
export type TInteraction = "creation" | "update" | "view";

/** A choice in a dropdown. */
export type TOption = {
  label: string;
  value: string;
};
