// Stock breed photos, used whenever a dog has no photo of its own.
// Files live in public/assets/photos (breeds/ for the generated set).

const DIR = "/assets/photos/breeds";

const photos: [RegExp, string][] = [
  [/cock(a|er)poo/, "/assets/photos/biscuit-portrait.jpg"],
  [/cava?poo|cavachon/, `${DIR}/cavapoo.jpg`],
  [/labradoodle|goldendoodle|doodle/, `${DIR}/labradoodle.jpg`],
  [/westie|west highland/, "/assets/photos/westie.jpg"],
  [/shih ?tzu/, `${DIR}/shih-tzu.jpg`],
  [/golden retriever|^golden$/, `${DIR}/golden-retriever.jpg`],
  [/labrador|^lab$/, `${DIR}/labrador.jpg`],
  [/bichon/, `${DIR}/bichon-frise.jpg`],
  [/schnauzer/, `${DIR}/miniature-schnauzer.jpg`],
  [/springer/, `${DIR}/springer-spaniel.jpg`],
  [/cocker|spaniel/, `${DIR}/cocker-spaniel.jpg`],
  [/bernese/, `${DIR}/bernese-mountain-dog.jpg`],
  [/yorkshire|yorkie/, `${DIR}/yorkshire-terrier.jpg`],
  [/border collie|collie/, `${DIR}/border-collie.jpg`],
  [/poodle/, `${DIR}/toy-poodle.jpg`],
  [/pomeranian|^pom$/, `${DIR}/pomeranian.jpg`],
  [/husky|malamute/, `${DIR}/husky.jpg`],
  [/french bulldog|frenchie/, `${DIR}/french-bulldog.jpg`],
  [/dachshund|sausage/, `${DIR}/dachshund.jpg`],
  [/jack russell|jrt/, `${DIR}/jack-russell.jpg`],
];

/** A stock photo for the breed, or undefined if we don't have one. */
export function breedPhoto(breed: string | undefined): string | undefined {
  const b = (breed ?? "").trim().toLowerCase();
  if (!b) return undefined;
  return photos.find(([re]) => re.test(b))?.[1];
}

/** The dog's own photo, else its breed's stock photo. */
export function dogPhoto(dog: { photoUrl?: string; breed?: string }): string | undefined {
  return dog.photoUrl || breedPhoto(dog.breed);
}
