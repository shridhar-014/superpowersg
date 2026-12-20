# Website image plan (AI-generated with Higgsfield)

Ten mood images for jaypeesports.in, generated with the Higgsfield connector.
Real event and client photos stay as they are: they are the proof. AI images
only fill the places that today have line art or no photo.

## How to run it

1. Sign up for Higgsfield Starter, then connect Higgsfield at
   https://claude.ai/customize/connectors.
2. Start a new Claude Code session on this repository and say:
   "Generate the website images from website/IMAGE-PLAN.md".
3. Claude makes 2–3 options per image, shows them, and publishes the
   ones you pick.

Budget: about 30 generations. On Starter (270 credits a month) that is
roughly 60–90 credits, depending on the model.

## Rules for every image

- Photo-real sports campaign photography, not illustration.
- Indian athletes and settings, natural skin and faces.
- Kits are plain: black and ember red (#ff3b1f), with no logos, no text,
  no numbers, no brand marks of any kind.
- Equipment is unbranded: no maker names on balls, bats or shoes.
- No crowds holding banners, no stadium signage, no watermarks.
- Never caption an AI image as a real event, team or client.
- Save as JPEG (quality ~82), longest side 1600px, in `assets/ai/`.

Style line to add to every prompt:

> cinematic sports campaign photo, dark charcoal background, single warm
> ember-red rim light, deep shadows, shallow depth of field, 35mm, subtle
> film grain, no text, no logos, no watermark

## The ten images

| # | File | Where it goes | Shape | Replaces |
|---|------|---------------|-------|----------|
| 1 | `door-team.jpg` | Homepage door "Kit out your team" | 4:5 | real showcase photo (moves to the Teamwear section only) |
| 2 | `door-shop.jpg` | Homepage door "Shop for yourself" | 4:5 | gear line art |
| 3 | `uniforms.jpg` | Products → Uniforms | 4:5 | National Games photo |
| 4 | `sportswear.jpg` | Products → Sportswear | 4:5 | international event photo |
| 5 | `athleisure.jpg` | Products → Athleisure | 4:5 | empty tile |
| 6 | `equipment.jpg` | Products → Equipment (wide tile) | 16:9 | gear line art |
| 7 | `made-to-order.jpg` | Products → Made to order | 4:5 | empty tile |
| 8 | `kit-room.jpg` | Homepage "Online store" band | 16:9 | plain ember panel |
| 9 | `shop-hero.jpg` | Shop page intro background | 16:9 | faint gear line art |
| 10 | `floodlights.jpg` | Contact section background | 16:9 | plain dark panel |

Track Suits keeps the real `team-jaypee-kit.jpg` photo.

### Prompts

1. **door-team** — A youth football squad of Indian teenagers in a tight
   pre-match huddle on a floodlit grass pitch at dusk, arms over shoulders,
   wearing plain black jerseys with ember-red sleeves, seen from slightly
   low, faces focused.
2. **door-shop** — A football, a cricket bat with a red leather ball, a
   basketball and a shuttlecock arranged on dark textured concrete under a
   single spotlight, all unbranded, top-down three-quarter angle, room on
   the right for text.
3. **uniforms** — Indian school students aged 12–14 in plain white and
   ember-red sports uniforms lining up on a dusty school ground in morning
   light, one student in front smiling, shallow focus.
4. **sportswear** — An Indian sprinter mid-stride on a red running track,
   plain black singlet with an ember-red panel, motion blur on the
   background, sweat and muscle detail.
5. **athleisure** — A young Indian man and woman walking on a quiet city
   street at sunrise in plain black joggers, hoodies and trainers, relaxed,
   coffee cup in hand, warm side light.
6. **equipment** — Wide shot: a row of unbranded sports gear on a dark
   shelf (footballs, volleyballs, hockey sticks, cricket bats, basketballs),
   lit from one side with an ember-red rim, lots of dark space on the left
   for text.
7. **made-to-order** — Macro close-up of a sublimated polyester jersey
   fabric with a sharp ember-red and black geometric pattern, mesh texture
   visible, tailor's chalk and measuring tape at the edge of frame.
8. **kit-room** — A neat rack of plain black and ember-red jerseys and
   tracksuits hanging in a dim kit room, one spotlight from above, shallow
   depth of field.
9. **shop-hero** — An open black kit bag spilling a football, shin guards,
   a cricket ball and a water bottle onto a locker-room bench, all
   unbranded, moody low light.
10. **floodlights** — Stadium floodlights glowing against a deep night sky
    over an empty pitch, light haze, warm ember tint, no signage, lots of
    empty sky for text.

## After generating

- Check each picked image at phone and desktop size for stray text, logos,
  extra fingers or warped faces. Regenerate any that fail.
- Give each one plain alt text describing what is shown (for example,
  "Youth football squad in a huddle"), never a client or event name.
- Update `index.html`, `shop.html` and `styles.css`, bump the
  `?v=` query strings, test on phone and desktop, then publish.
