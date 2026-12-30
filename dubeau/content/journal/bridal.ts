import type { Post } from "./index";

export const bridal: Post = {
  slug: "wedding-hair-worked-backwards",
  subject: "Bridal",
  title: "Wedding hair, worked backwards",
  standfirst: "Start with the morning you want, then count back. A calm plan for the months before.",
  image: "bridalTrial",
  service: "bridal-occasion",
  look: "bridalWide",
  status: "draft",
  body: [
    { kind: "text", text: "The best wedding mornings are a bit boring. Somebody makes tea, there’s music on, and nobody is seeing their hair for the first time. Getting there is mostly a matter of doing things in the right order." },
    { kind: "heading", text: "The order we’d suggest" },
    { kind: "list", items: [
      { name: "As soon as you have a date.", text: "Ask us to hold it. Saturdays in summer go first." },
      { name: "Around six months before.", text: "Start any big colour change. It’s kinder to do it in stages, and you’ll have time to change your mind." },
      { name: "Around two months before.", text: "Have your trial. Bring the dress or a photo of its neckline, and anything you plan to wear in your hair." },
      { name: "Two to three weeks before.", text: "Your last colour. It has settled by the day, and it still looks fresh. Book its patch test when you book the colour." },
      { name: "The day before.", text: "Wash it, dry it, leave it alone. Very clean hair slips out of pins." },
    ] },
    { kind: "picture", image: "bridal", caption: "Loose braids into a low chignon, with gypsophila." },
    { kind: "heading", text: "Up, down or somewhere between" },
    { kind: "text", text: "Start with the dress rather than the hair. A high back or a lot of detail at the neck usually wants hair up and out of the way. A plain or open back can take something looser. If you can’t decide, half up is not a compromise: it keeps your face clear in the photographs and still moves when you do." },
    { kind: "text", text: "Then think about the day itself. Where is it, how long will you be outside, and will you be dancing? This is Scotland, so we plan for wind. A style that needs perfect weather isn’t the right one, however good it looked on somebody else." },
    { kind: "heading", text: "What to bring to your trial" },
    { kind: "text", text: "Three photos are more use than thirty. Pick one you love, one you like a detail of, and one you definitely don’t want. The last is often the most helpful. Wear something with a similar neckline, and do your make-up roughly as you will on the day." },
    { kind: "text", text: "Leave time to wear it afterwards. Keep it in for the evening, sit in the car, put your coat on and take it off again. If something slips or pulls we’d much rather hear about it then." },
    { kind: "quote", text: "Nobody should be seeing their hair for the first time that morning." },
    { kind: "heading", text: "On the day" },
    { kind: "text", text: "Wear a shirt that buttons, so nothing has to go over your head. Eat something. Let whoever is most nervous go first, which is not always the bride. And have one person hold the grips, the spray and the list, so you don’t have to." },
    { kind: "text", text: "Take a picture from behind before you leave. It’s the view everyone else will have for most of the ceremony, and the one you’ll forget to check." },
  ],
};
