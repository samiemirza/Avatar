import type { OrganConfigEntry } from "../types/anatomy";

// Update nodeName values to match exact names in your GLB hierarchy.
export const ORGAN_CONFIG: OrganConfigEntry[] = [
  {
    id: "heart",
    label: "Heart",
    nodeName: "Heart",
    nodeAliases: ["VH_M_heart"],
  },
  {
    id: "brain",
    label: "Brain",
    nodeName: "Brain",
    nodeAliases: ["Allen_brain"],
  },
  // Keep nodeName values exactly as they exist in the GLB (including misspellings).
  {
    id: "gall_bladder",
    label: "Gall Bladder",
    nodeName: "Gal Bladder",
    nodeAliases: ["Gall Bladder", "VH_M_gallbladder"],
  },
  {
    id: "large_intestine",
    label: "Large Intestine",
    nodeName: "L Intestine",
    nodeAliases: ["L intestine", "Large Intestine", "VH_M_colon", "Colon"],
  },
  {
    id: "liver",
    label: "Liver",
    nodeName: "Liver",
    nodeAliases: ["VH_M_liver"],
  },
  {
    id: "lungs",
    label: "Lungs",
    nodeName: "Lungs",
    nodeAliases: ["VH_M_lungs"],
  },
  {
    id: "small_intestine",
    label: "Small Intestine",
    nodeName: "S Intestine",
    nodeAliases: ["S intestine", "Small Intestine", "VH_M_small_intestine"],
  },
  {
    id: "stomach",
    label: "Stomach",
    nodeName: "Stomach",
    nodeAliases: ["LAMBUNG", "VH_M_stomach"],
  },
  {
    id: "tripo_node_cf812434_f614",
    label: "Tripo Node",
    nodeName: "tripo_node_cf812434-f614-494b-a04a-44c8259c4fb6",
    nodeAliases: ["tripo_node"],
  },
  { id: "breasts", label: "Breasts", nodeName: "Breasts" },
  {
    id: "kidneys",
    label: "Kidneys",
    nodeName: "Kidneys",
    nodeAliases: ["Kidney", "VH_M_left_kidney", "VH_M_right_kidney"],
  },
  {
    id: "mouth",
    label: "Mouth",
    nodeName: "Mouth",
    nodeAliases: ["VH_M_mouth"],
  },
  { id: "ovaries", label: "Ovaries", nodeName: "Ovaries" },
  {
    id: "pancrease",
    label: "Pancrease",
    nodeName: "Pancrease",
    nodeAliases: ["Pancreas", "VH_M_pancreas"],
  },
];
