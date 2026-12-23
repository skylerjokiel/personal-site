import type { Color } from './stage';

/** Small pictures: # is black, . is white, and a letter is the color next to it. */
type Picture = [rows: string[], inks?: Record<string, Color>];

/** What can rain down, with the words that mean it. */
export const THINGS: [RegExp, Picture][] = [
  [/books?|novels?/i, [['###############', '#aaaaaaaaaaaa##', '#a########aaa##', '#a#......#aaa##', '#a########aaa##', '#aaaaaaaaaaaa##', '#aaaaaaaaaaaa##', '#aaaaaaaaaaaa##', '###############', '#............##', '###############'], { a: 'red' }]],
  [/hearts?|love|valentine/i, [['  ###   ###  ', ' #aaa# #aaa# ', '#a..aa#aaaaa#', '#a.aaaaaaaaa#', '#aaaaaaaaaaa#', ' #aaaaaaaaa# ', '  #aaaaaaa#  ', '   #aaaaa#   ', '    #aaa#    ', '     #a#     ', '      #      '], { a: 'red' }]],
  [/stars?/i, [['      #      ', '     #a#     ', '     #a#     ', ' ####aaa#### ', '#aaaaaaaaaaa#', ' #aaaaaaaaa# ', '  #aaaaaaa#  ', '  #aaa#aaa#  ', ' #aa## ##aa# ', ' ###     ### '], { a: 'yellow' }]],
  [/(floppy |floppies|diskettes?|disks?)/i, [['############# ', '#a#......#aa##', '#a#...##.#aaa#', '#a#...##.#aaa#', '#a#......#aaa#', '#aa######aaaa#', '#aaaaaaaaaaaa#', '#a##########a#', '#a#........#a#', '#a#.######.#a#', '#a#........#a#', '#a#.######.#a#', '##############'], { a: 'blue' }]],
  [/letters?|e?-?mails?|envelopes?/i, [['################', '##............##', '#.##........##.#', '#...##....##...#', '#.....####.....#', '#..............#', '#..............#', '#..............#', '#..............#', '################']]],
  [/coins?|money|gold/i, [['   #####   ', '  #aaaaa#  ', ' #aaa#aaa# ', '#aaa###aaa#', '#aaa#aaaaa#', '#aaa###aaa#', '#aaaaa#aaa#', '#aaa###aaa#', ' #aaa#aaa# ', '  #aaaaa#  ', '   #####   '], { a: 'yellow' }]],
  [/\bmice\b|\bmouses?\b/i, [['      ##  ', '     #  # ', '    #     ', '  #####   ', ' #..#..#  ', '#...#...# ', '#...#...# ', '######### ', '#.......# ', '#.#...#.# ', '#.......# ', '#..###..# ', ' #.....#  ', '  #####   ']]],
  [/pointers?|cursors?|arrows?/i, [['#          ', '##         ', '#.#        ', '#..#       ', '#...#      ', '#....#     ', '#.....#    ', '#......#   ', '#.......#  ', '#.....#####', '#..#..#    ', '#.# #..#   ', '##  #..#   ', '#    ##    ']]],
  [/cats?|kittens?|kitt(y|ies)/i, [['#         #   ', '##       ##   ', '#a#######a#   ', '#aaaaaaaaa#  #', '#a##aaa##a# ##', '#aaaa#aaaa# # ', ' #aa###aa#  # ', '  #######  ## ', ' #aaaaaaa###  ', ' #aaaaaaaa#   ', ' #aa#a#aaa#   ', ' ##########   '], { a: 'orange' }]],
];

const BODY = [
  '                  #   # ',
  '###               ## ## ',
  '  ##              ##### ',
  '   #             ##.##.#',
  '   ##            #######',
  '    ################### ',
  '    ##################  ',
  '    #################   ',
  '    ################    ',
  '    ################    ',
];
/** A cat on its way to the right, a step at a time. */
export const WALK = [
  [...BODY, '   ###  ##   ##  ###    ', '  ##     ## ##     ##   ', '  ##      ###       ##  '],
  [...BODY, '    ### ##   ### ##     ', '     ## ##    ## ##     ', '     ##  ##   ##  ##    '],
  [...BODY, '     ####     ####      ', '     ####     ####      ', '     ## ##    ## ##     '],
];
export const SIT = [
  '    #    #     ',
  '    ##  ##     ',
  '    ######     ',
  '   #.####.#    ',
  '   #..##..#    ',
  '   ########    ',
  '    ######     ',
  '    #######    ',
  '   #########   ',
  '   ##########  ',
  '   ##########  ',
  '   ########### ',
  '   ########### ',
  '   ## ## ##### ',
  '#  ## ## ##### ',
  '################',
];
export const FISH: Picture[] = [
  [['     #####      ', '   ##aaaaa##  ##', '  #aa#aaaa.a##a#', ' #.#aa#aaa.aaaa#', ' #aaaa#aaa.aaaa#', '  #aa#aaaa.a##a#', '   ##aaaaa##  ##', '     #####      '], { a: 'orange' }],
  [['    ###      ', '  ##b.b##  ##', ' #.#b.b.b##b#', '#aabb.b.bbbb#', ' #ab#.b.b##b#', '  ##b.b##  ##', '    ###      '], { a: 'yellow', b: 'purple' }],
  [['       ##         ', '    ###..###      ', '  ##........##  ##', ' #.#..........##.#', '#................#', ' ####.........##.#', '  ##........##  ##', '    ########      ']],
];
export const ENGINE = [
  '                      #####    ',
  ' ##############       #aaa#    ',
  ' #bbbbbbbbbbbb#        #a#     ',
  '  ############         #a#     ',
  '  #a#......#a#    ##   #a#     ',
  '  #a#......#a#   #bb#  #a#     ',
  '  #a#......#a##############    ',
  '  #a#......#aaaaaaaaaaaaaaa#   ',
  '  #a########aaaaaaaaaaaaaaa##  ',
  '  #aaaaaaaaaaaaaaaaaaaaaaaa#.# ',
  '  #aaaaaaaaaaaaaaaaaaaaaaaa##  ',
  '  #aaaaaaaaaaaaaaaaaaaaaaaa#   ',
  '  ############################ ',
  '  #########################bbb#',
  '                          ######',
];
export const SAUCER = [
  '               ##########               ',
  '             ##..........##             ',
  '            #..#..........##            ',
  '           #..#...##.##....##           ',
  '           #.....#######...##           ',
  '          #......##.#.##....##          ',
  '      ############################      ',
  '   ###aaaaaaaaaaaaaaaaaaaaaaaaaaaa###   ',
  ' ##aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa## ',
  '#aaabbaaaabbaaaabbaaaabbaaaabbaaaabbaaa#',
  ' ##abbaaaabbaaaabbaaaabbaaaabbaaaabba## ',
  '   ######aaaaaaaaaaaaaaaaaaaaaa######   ',
  '         ######################         ',
];
export const BOMB = ['       ## ', '      #   ', '     ###  ', '    ##### ', '  ####### ', ' #..#######', '#..########', '#.#########', '###########', '###########', ' ######### ', '  #######  ', '    ###    '];
