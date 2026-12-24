# Jaypee photo style

Every campaign photo on the website follows the same five rules. They come from the opening
photograph (two martial artists in white under a football), so the whole site looks like one shoot.

1. **Blue world.** Floors, courts, turf and sky are blue, from midnight navy in the shadows to cobalt where light lands.
2. **White kit.** Clothing is plain white. The one exception is team kit, which is royal blue and white, because that section sells team colours.
3. **One warm colour.** The ball or the bat is the only warm thing in the frame, so the eye goes to the sport.
4. **One hard light from the upper left.** Deep, sharp shadows, thin cool edge light, real sweat, water, wood and cloth.
5. **Close on the action.** Hands, feet, backs and equipment. No faces in the square photos.

Framing: square, action in the upper and right part, darker lower left for the title, line and button.
Never: logos, lettering, badges, other brands, smoke, neon, speed trails, or a picture shown as an exact product for sale.
The JP logo was tried on the kit and the owner chose to leave it off. It stays in the header and footer.

## Where each photo is used

| File (assets/look) | Place |
|---|---|
| wide-football | Shop by sport, first photo, grows to fill the screen |
| sport-cricket, sport-basketball | Shop by sport, pair of squares. Also the shop header for that sport |
| pop-volleyball, pop-hockey | Shop by sport, break out of their frames |
| all-sports | Shop by sport, last photo, full screen. Also the header of Shop, Stores and Page not found |
| teamwear-huddle, teamwear-stitch | Custom teamwear, full screen, the second slides over the first. Also the shop header for Sportswear and School Uniforms |
| assets/hero/hero-martial, hero-cricket, hero-football, hero-hockey, hero-basketball | The five opening slides. `wide` files are for computers and phones held sideways, `phone` files for upright phones |
| assets/hero/ball, ball-cricket, ball-football, ball-hockey, ball-basketball | The ball that drops out of each opening slide |
| sport-football, sport-volleyball, sport-hockey | Shop header for that sport. Football is also the header of the Keep-Up Challenge |

Each photo is saved at 720, 1080 and 1600 px. Full-screen photos also have a 1900 or 2048 px file.

## Opening slides

These follow the opening photograph, not the square photos: a pure black studio, plain white kit, a cobalt light on the
floor and one ball in the empty space above. No visible faces in the four new ones. The ball is painted out of each photo
and laid back on top as its own file, so it can fall when the page is scrolled. To change a slide, edit the list at the
top of `website/slides.js`. The four new photos are 2720 x 1536, Seedream 5.5, with the opening photograph attached.

Marks that looked like a maker's label were painted out of the cricket photo (bat, glove, helmet, shoe).

## Out-of-frame photos

A file ending in `-cut` is the same photo with the background removed. It lies exactly on top of the original,
and the original is cropped smaller, so the ball, hands or stick stick out of the frame. If a photo is replaced,
its `-cut` file must be made again from the new photo at the same size.

## Text to reuse for a new photo

> [Describe one sporting moment, close up, camera position first.]
>
> Campaign look, the same in every picture: full-frame camera, 1/2000 s. One hard key light from the upper left, a thin cool rim light behind, deep natural shadows. The whole world is blue, from midnight navy in the shadows to cobalt where the light lands. Clothing is plain white with visible woven texture. The [ball] is the only warm colour in the frame. Natural brown skin with pores and sweat, fine film grain, never plastic or over-retouched. Use the attached photographs only for their light, contrast, black level and colour. Do not copy their people, poses, court or balls.
>
> Square frame. The action sits in the upper and right two thirds. The lower-left quarter is darker and simple so white text can be placed there later. No visible face. Exactly one ball. Everything is unbranded: no logos, letters, numbers, badges, stripes, text, watermark, extra limbs.

Attach two pictures: the opening photograph and the basketball square. Model used: Seedream 5.5 on Higgsfield, 2K, square, 1.5 credits each on 24 Dec 2026.

## Credits used

24 Dec 2026: 18 credits for 13 pictures (995.75 before, 977.75 after). Nine are on the site. Not used: two tests on another model, a hockey picture with two balls, and a second cricket idea.

24 Dec 2026, opening slides: 7.5 credits for 5 pictures (977.75 before, 970.25 after): four slide photos and one sheet of four balls. All are on the site.
