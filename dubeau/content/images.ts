/**
 * The image map. `files` is tried in order and the first one present in
 * public/images/dubeau is used, so dropping in a missing original replaces its
 * stand-in at the next build with no code change.
 */
export const IMAGE_DIR = "/images/dubeau";

export type Source = {
  file: string;
  width: number;
  height: number;
  /** object-position: keeps faces and hair in frame when the crop changes. */
  focus?: string;
};

export type Picture = { alt: string; files: Source[] };

const portrait = { width: 864, height: 1152 };
const landscape = { width: 1344, height: 756 };

const P = (file: string, focus?: string): Source => ({ file, ...portrait, focus });
const L = (id: string, focus?: string): Source => ({
  file: `watermarked_img_${id}.jpg`,
  ...landscape,
  focus,
});

export const images = {
  exterior: {
    alt: "The Du Beau shopfront on Calder Road: a charcoal timber frontage set into a sandstone cottage, arched mirrors lit behind the windows",
    files: [
      P("e76af4ff.jpeg", "50% 62%"),
      L("16838680770663019515"),
      L("4528843827517541955"),
    ],
  },
  award: {
    alt: "Framed Scotland’s Business Awards certificate, National Winner, Best Scottish Business, on a timber ledge against the stone wall",
    files: [L("4218561803237773438")],
  },
  salonFloor: {
    alt: "The salon floor: leather chairs and a row of arched mirrors beside an exposed stone pillar",
    files: [
      L("3492924147583527410"),
      { file: "salon-lounge-wide.jpg", ...landscape, focus: "62% 50%" },
    ],
  },
  swatches: {
    alt: "A colourist and client looking through a book of hair colour swatches",
    files: [L("9275128512945603803", "62% 50%")],
  },
  lounge: {
    alt: "A latte, a glass of water and an orange spritz on a marble table with brass legs, beside a leather armchair",
    files: [P("aef609bc.jpeg")],
  },
  dog: {
    alt: "A golden cocker spaniel lying beside a water bowl and leather armchairs in the salon lounge",
    files: [L("4218561803237773537", "80% 60%")],
  },
  foils: {
    alt: "A colourist brushing lightener through a section of hair laid on foil",
    files: [L("12353842950662134021", "40% 50%")],
  },
  foilDetail: {
    alt: "Close view of a tint brush working product into fine woven strands over foil",
    files: [L("15396670936389468233", "58% 50%")],
  },
  basin: {
    alt: "The backwash basin and leather chair beside the stone wall",
    files: [
      L("5302061118750951969"),
      { file: "salon-basin-detail.jpg", width: 756, height: 1008 },
    ],
  },
  cut: {
    alt: "A stylist cutting a client’s hair in front of an arched mirror",
    files: [L("18208539462546055462", "72% 50%")],
  },
  blowDry: {
    alt: "A stylist blow-drying a client’s long brunette hair with a round brush",
    files: [L("9793868103432772056", "38% 50%")],
  },
  balayage: {
    alt: "Long waves in warm honey and caramel balayage, seen from behind",
    files: [P("3cfe1b22.jpeg"), L("10716985698963479844", "44% 50%")],
  },
  brunette: {
    alt: "Deep brunette waves threaded with caramel ribbons, seen from behind",
    files: [L("13115654012461943129")],
  },
  blonde: {
    alt: "A client smiling, with creamy blonde waves brightest around the face",
    files: [L("9175370187045564879", "48% 40%")],
  },
  bob: {
    alt: "A textured brunette bob, seen from the side",
    files: [L("7386102204477215469")],
  },
  copper: {
    alt: "Glossy copper waves, seen from behind",
    files: [L("17075358692654190424")],
  },
  bridal: {
    alt: "A braided low chignon dressed with gypsophila, loose tendrils at the neck",
    files: [P("dfcd4193.jpeg"), L("13467811478328593951", "46% 50%")],
  },
  coffee: {
    alt: "A latte and a glass of water on a brass tray, with the salon’s arched mirrors beyond",
    files: [L("7473308955121288133", "55% 50%")],
  },
  retail: {
    alt: "Shelves of haircare set against the stone wall",
    files: [L("6022183023744056813")],
  },
} satisfies Record<string, Picture>;

export type ImageKey = keyof typeof images;
