/**
 * Drawings in the format that `picture.ts` reads. The AI adapts them to whatever is asked for,
 * and Lefty draws them as they are when the AI can't be reached.
 */
export const EXAMPLES = {
  cat: `tail: curve 104 98 126 96 130 78 122 66 thick
body: oval 80 90 27 23 gray
left ear: poly 58 50 60 20 78 36 gray
right ear: poly 102 50 100 20 82 36 gray
head: oval 80 52 28 22 white
left eye: oval 69 49 4 6 black
right eye: oval 91 49 4 6 black
left glint: oval 70 47 1 1 white
right glint: oval 92 47 1 1 white
nose: poly 77 57 83 57 80 61 black
mouth: curve 80 61 76 66 71 63
mouth: curve 80 61 84 66 89 63
whisker: line 60 58 40 54
whisker: line 60 61 40 63
whisker: line 100 58 120 54
whisker: line 100 61 120 63
left paw: oval 68 110 9 5 white
right paw: oval 92 110 9 5 white`,
  dog: `tail: curve 104 96 122 90 128 74 thick
body: oval 80 90 27 23 light
tummy: oval 80 94 15 16 white
head: oval 80 50 27 24 white
patch: oval 91 45 9 11 gray
left ear: blob 58 32 46 38 40 60 48 72 56 60 62 42 dark
right ear: blob 102 32 114 38 120 60 112 72 104 60 98 42 dark
left eye: oval 69 46 4 5 black
right eye: oval 91 46 4 5 black
snout: oval 80 61 13 9 white
tongue: oval 80 74 5 8 gray
nose: oval 80 57 6 4 black
mouth: curve 68 66 74 70 80 66 86 70 92 66
collar: line 64 73 96 73 thick
left paw: oval 66 110 10 6 white
right paw: oval 94 110 10 6 white`,
  elephant: `left foot: box 56 92 16 22 gray
right foot: box 88 92 16 22 gray
body: oval 80 86 33 22 gray
left ear: blob 58 22 34 12 14 26 16 54 34 70 56 60 gray
right ear: blob 102 22 126 12 146 26 144 54 126 70 104 60 gray
left inner ear: blob 52 30 36 24 24 34 28 50 40 58 52 52 white
right inner ear: blob 108 30 124 24 136 34 132 50 120 58 108 52 white
head: oval 80 42 29 28 light
left tusk: poly 66 62 74 62 66 78 white
right tusk: poly 86 62 94 62 94 78 white
trunk: blob 73 48 87 48 88 72 92 92 104 94 104 104 86 104 76 88 light
wrinkle: line 74 60 87 60
wrinkle: line 74 68 88 68
wrinkle: line 75 76 89 76
left eye: oval 66 40 3 4 black
right eye: oval 94 40 3 4 black
left brow: line 61 32 69 30
right brow: line 91 30 99 32`,
  fish: `bubble: oval 20 34 4 4 white
bubble: oval 12 20 3 3 white
tail: poly 112 60 146 30 138 60 146 90 stripes
top fin: poly 58 36 84 14 100 40 dark
bottom fin: poly 66 84 82 106 92 82 dark
body: oval 74 60 44 28 light
head: blob 32 52 46 38 56 36 60 60 56 84 46 82 32 68 white
eye: oval 48 54 6 7 white
pupil: oval 46 55 2 3 black
mouth: curve 32 70 40 73 46 70 thick
fin: poly 72 60 92 52 90 72 stripes
floor: curve 0 112 40 108 80 113 120 108 159 112`,
  rocket: `star: oval 24 24 1 1 black
star: oval 136 34 1 1 black
star: oval 128 84 1 1 black
moon: oval 28 84 12 12 dots
flame: poly 70 92 90 92 86 104 80 117 74 104 stripes
left fin: poly 64 66 44 96 64 90 black
right fin: poly 96 66 116 96 96 90 black
body: blob 80 6 94 28 97 56 92 92 68 92 63 56 66 28 white
nose: poly 80 6 90 24 70 24 dark
window: oval 80 44 9 9 light
face: oval 80 45 5 6 white
eye: oval 78 44 0 0 black
eye: oval 82 44 0 0 black
stripe: box 66 74 28 7 gray
nozzle: box 72 92 16 4 black`,
  person: `left leg: line 80 78 66 112 thick
right leg: line 80 78 94 112 thick
left arm: line 80 54 54 38 thick
right arm: line 80 54 106 68 thick
shirt: poly 68 46 92 46 96 82 64 82 stripes
head: oval 80 28 17 17 white
hair: blob 62 26 66 10 80 6 94 10 98 26 88 16 72 16 black
left eye: oval 74 28 1 2 black
right eye: oval 86 28 1 2 black
smile: curve 72 35 80 40 88 35
left shoe: oval 62 112 6 3 black
right shoe: oval 98 112 6 3 black
ground: line 20 116 140 116`,
  car: `road: line 0 104 159 104 thick
smoke: oval 14 86 5 4 white
smoke: oval 6 78 4 3 white
roof: poly 44 60 58 34 100 34 118 60 white
back window: poly 52 58 62 40 77 40 77 58 light
front window: poly 83 58 83 40 97 40 109 58 light
body: blob 22 62 44 58 118 58 144 66 146 88 80 90 20 88 gray
door: line 80 58 80 88
handle: line 86 68 93 68 thick
headlight: oval 141 72 4 5 white
bumper: box 14 82 10 7 white
back wheel: oval 48 90 14 14 black
front wheel: oval 116 90 14 14 black
back hub: oval 48 90 6 6 white
front hub: oval 116 90 6 6 white`,
  tree: `ground: line 0 110 159 110
trunk: poly 70 110 74 66 86 66 90 110 dark
left leaves: oval 56 54 24 20 gray
right leaves: oval 104 54 24 20 gray
top leaves: oval 80 32 28 24 gray
middle leaves: oval 80 54 26 18 gray
apple: oval 62 50 4 4 white
apple: oval 98 46 4 4 white
apple: oval 80 26 4 4 white
grass: line 24 110 21 103
grass: line 24 110 27 102
grass: line 132 110 129 102
grass: line 132 110 136 104`,
  robot: `antenna: line 80 14 80 24 thick
bulb: oval 80 11 5 5 black
left arm: line 52 70 34 86 thick
right arm: line 108 70 126 54 thick
left hand: oval 32 89 6 6 white
right hand: oval 128 50 6 6 white
left leg: box 62 94 12 16 dark
right leg: box 86 94 12 16 dark
body: box 52 60 56 36 light
panel: box 62 67 36 16 white
button: oval 70 75 3 3 black
button: oval 80 75 3 3 gray
button: oval 90 75 3 3 black
neck: box 74 54 12 6 dark
head: box 54 24 52 31 white
left eye: oval 68 36 5 5 black
right eye: oval 92 36 5 5 black
mouth: box 66 45 28 6 stripes`,
  horse: `ground: line 0 112 159 112
tail: blob 42 58 28 64 24 88 32 92 38 72 46 66 black
far back leg: box 56 74 7 34 dark
far front leg: box 94 74 7 34 dark
body: oval 74 66 34 18 light
near back leg: box 46 72 8 40 light
near front leg: box 100 72 8 40 light
neck: poly 88 58 108 24 122 34 108 72 light
mane: blob 106 18 94 34 86 52 92 56 104 36 112 24 black
ear: poly 110 20 113 8 119 20 light
head: blob 106 22 118 18 134 32 142 42 136 50 124 44 110 38 light
eye: oval 119 28 2 2 black
nostril: oval 136 43 1 1 black
mouth: line 128 47 136 45
hoof: box 46 107 9 5 black
hoof: box 100 107 9 5 black`,
  boat: `sea: box 0 86 160 34 light
sun: oval 132 22 11 11 white
mast: line 76 20 76 84 thick
big sail: poly 80 24 80 74 118 74 white
small sail: poly 72 32 72 74 44 74 stripes
hull: poly 36 82 124 82 110 100 50 100 dark
wave: curve 4 100 14 96 24 100 34 96
wave: curve 122 108 132 104 142 108 152 104`,
  house: `line 0 104 159 104
box 44 56 72 48 white
poly 36 56 80 22 124 56 bricks
box 98 24 9 20 dark
curve 102 20 106 14 100 9 105 4
box 72 76 16 28 dark
oval 84 91 1 1 white
box 52 66 13 13 white
line 58 66 58 78
line 52 72 64 72
box 95 66 13 13 white
line 101 66 101 78
line 95 72 107 72
box 17 82 5 22 dark
oval 19 72 12 16 gray`,
  flower: `curve 80 62 78 84 82 112 thick
blob 81 100 98 82 108 84 100 98 dark
blob 80 94 62 78 53 82 62 95 dark
oval 80 26 11 13 white
oval 62 38 13 11 white
oval 98 38 13 11 white
oval 68 57 12 12 white
oval 92 57 12 12 white
oval 80 43 11 11 gray
line 0 113 159 113`,
  face: `oval 80 60 46 46 white
oval 64 48 5 8 black
oval 96 48 5 8 black
curve 54 70 66 86 80 90 94 86 106 70 thick
line 50 68 57 72
line 103 72 110 68`,
};
