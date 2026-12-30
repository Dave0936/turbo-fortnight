/**
 * The image map. `files` is tried in order and the first one present in
 * public/images/dubeau is used, so dropping in a missing original replaces its
 * stand-in at the next build with no code change.
 */
export const IMAGE_DIR = "/images/dubeau";

/** The two frames every photograph is shot for. Pages pick a slot to match. */
export type Slot = "3:4" | "16:9";

export type Source = {
  file: string;
  width: number;
  height: number;
  slot: Slot;
  /** object-position: keeps faces and hair in frame when the crop changes. */
  focus?: string;
};

export type Picture = { alt: string; files: Source[] };

const P = (file: string, focus?: string): Source => ({ file, width: 864, height: 1152, slot: "3:4", focus });
const L = (file: string, focus?: string): Source => ({ file, width: 1344, height: 756, slot: "16:9", focus });
const W = (id: string, focus?: string) => L(`watermarked_img_${id}.jpg`, focus);

export const images = {
  // The salon
  frontage: { alt: "The salon on Calder Road: a stone cottage with a charcoal Du Beau sign over the open door and a bay tree either side", files: [L("calder-road-frontage.jpg")] },
  exterior: { alt: "A charcoal timber shopfront with the Du Beau name over the door, arched mirrors lit behind the windows", files: [P("e76af4ff.jpeg", "50% 62%"), W("16838680770663019515")] },
  salonFloor: { alt: "The salon floor: leather armchairs, a marble table and a row of arched mirrors beside an exposed stone pillar", files: [L("salon-lounge-wide.jpg", "50% 80%")] },
  floorQuiet: { alt: "The salon floor before the first appointment, with armchairs by the stone pillar and reception beyond", files: [W("3492924147583527410"), L("salon-lounge-floor.jpg")] },
  floorBusy: { alt: "Stylists at work along the row of arched mirrors", files: [L("salon-floor-working.jpg", "70% 50%")] },
  reception: { alt: "Reception: a curved charcoal desk with someone waiting to greet you, and shelves of haircare against the stone", files: [W("4528843827517541955"), L("reception-desk.jpg", "78% 50%")] },
  award: { alt: "Framed Scotland’s Business Awards certificate, National Winner, Best Scottish Business, on a timber ledge against the stone wall", files: [W("4218561803237773438")] },
  coffee: { alt: "A latte and a glass of water on a brass tray, with the salon’s arched mirrors beyond", files: [W("7473308955121288133", "62% 50%")] },
  spritz: { alt: "A latte, a glass of water and an orange spritz on a marble table with brass legs, beside a leather armchair", files: [P("aef609bc.jpeg")] },
  spritzHand: { alt: "A client in a leather armchair holding a spritz, a coffee on the table beside them", files: [P("spritz-in-hand.jpg", "50% 70%")] },
  dog: { alt: "A golden cocker spaniel lying on the salon floor beside a leather armchair and a water bowl", files: [P("dog-lounge.jpg", "50% 60%")] },
  dogWide: { alt: "A golden cocker spaniel lying by the leather armchairs in the salon lounge", files: [W("4218561803237773537", "80% 60%")] },
  retail: { alt: "Shelves of haircare set against the stone wall", files: [W("6022183023744056813", "34% 50%")] },

  // The appointment
  consultation: { alt: "A colourist lifting a client’s long caramel balayage beside an open swatch book, in front of the salon’s stone pillar", files: [L("colour-consultation.jpg", "67% 50%")] },
  chat: { alt: "A client with a coffee and a colourist laughing together over an open book of colour swatches", files: [L("swatch-chat.jpg", "42% 50%")] },
  swatches: { alt: "A colourist and client looking through a book of hair colour swatches", files: [W("9275128512945603803", "66% 50%")] },
  mirrorChat: { alt: "A stylist and client standing by the mirror, looking at a photo together", files: [L("consultation-mirror.jpg", "42% 50%")] },
  mixing: { alt: "A colourist weighing and mixing colour at the bench, in front of the stone wall", files: [P("colour-mixing.jpg", "60% 40%")] },
  foils: { alt: "Close view of a tint brush working product into fine woven strands over foil", files: [W("15396670936389468233", "58% 50%")] },
  foilsWide: { alt: "A colourist placing foils through a client’s long hair", files: [W("12353842950662134021", "42% 50%")] },
  basin: { alt: "A client lying back at the basin, eyes closed, while a stylist washes their hair", files: [W("5302061118750951969"), P("basin-wash.jpg", "50% 40%")] },
  cut: { alt: "A stylist cutting a client’s hair in front of an arched mirror", files: [W("18208539462546055462", "62% 50%")] },
  precisionCut: { alt: "A stylist cutting a bob, comb and scissors in hand", files: [P("precision-cut.jpg", "50% 40%")] },
  blowDry: { alt: "A stylist blow-drying a client’s long brunette hair with a round brush", files: [W("9793868103432772056", "38% 50%")] },
  mentor: { alt: "An apprentice placing foils while a mentor guides the section beside them", files: [L("apprentice-mentor.jpg", "44% 40%")] },
  bridalTrial: { alt: "A bridal trial: one stylist pinning the hair, another holding up a page of ideas", files: [L("bridal-trial.jpg", "36% 50%")] },

  // The finish
  balayage: { alt: "Long waves in warm honey and caramel balayage, seen from behind", files: [P("3cfe1b22.jpeg")] },
  balayageWide: { alt: "Warm caramel balayage in loose waves, in front of the arched mirrors", files: [W("10716985698963479844", "44% 50%")] },
  brunette: { alt: "Deep brunette waves threaded with caramel ribbons, seen from behind", files: [W("13115654012461943129", "42% 50%")] },
  brunetteWindow: { alt: "Long chestnut brunette waves in the light from the window", files: [P("brunette-window.jpg")] },
  blonde: { alt: "A client smiling, with creamy blonde waves brightest around the face", files: [W("9175370187045564879", "50% 50%")] },
  blondeBeige: { alt: "Cool beige blonde waves, seen from behind", files: [P("blonde-beige.jpg", "56% 40%")] },
  bob: { alt: "A textured brunette bob, seen from the side", files: [W("7386102204477215469", "38% 50%")] },
  copper: { alt: "Glossy copper waves, seen from behind", files: [W("17075358692654190424", "56% 50%")] },
  copperRibbons: { alt: "Bright copper with lighter ribbons through long waves", files: [P("copper-ribbons.jpg")] },
  bridal: { alt: "A braided low chignon dressed with gypsophila, loose tendrils at the neck", files: [P("dfcd4193.jpeg")] },
  bridalWide: { alt: "A braided bridal updo with small white flowers, by the salon window", files: [W("13467811478328593951", "46% 50%")] },
} satisfies Record<string, Picture>;

export type ImageKey = keyof typeof images;
