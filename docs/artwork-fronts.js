'use strict';
(() => {
function projectJacket({corners,frame:[w,h]}) {
  // Solve the four observed paper corners against the display rectangle.
  // Only the source photograph is rendered. No retouching or inferred pixels.
  const dest=[[0,0],[w,0],[w,h],[0,h]];
  const rows=corners.flatMap(([x,y],i)=>{
    const [u,v]=dest[i];
    return [[x,y,1,0,0,0,-x*u,-y*u,u],[0,0,0,x,y,1,-x*v,-y*v,v]];
  });
  for(let k=0;k<8;k++){
    let p=k;
    for(let j=k+1;j<8;j++)if(Math.abs(rows[j][k])>Math.abs(rows[p][k]))p=j;
    [rows[k],rows[p]]=[rows[p],rows[k]];
    const pivot=rows[k][k];
    if(Math.abs(pivot)<1e-9)throw Error('Invalid jacket geometry');
    rows[k]=rows[k].map(n=>n/pivot);
    for(let j=0;j<8;j++)if(j!==k){
      const factor=rows[j][k];
      rows[j]=rows[j].map((n,i)=>n-factor*rows[k][i]);
    }
  }
  const [a,b,c,d,e,f,g,hp]=rows.map(r=>r[8]);
  return [a,d,0,g,b,e,0,hp,0,0,1,0,c,f,0,1].map(n=>+n.toFixed(12)).join(',');
}
const fronts={
 "unstoppable": {
  "asset": "/assets/unstoppable-note.jpg",
  "sourceSize": [
   1280,
   670
  ],
  "frame": [
   1000,
   1000
  ],
  "corners": [
   [
    631,
    102
   ],
   [
    1100,
    101
   ],
   [
    1099,
    580
   ],
   [
    632,
    580
   ]
  ]
 },
 "unbelievable": {
  "asset": "/assets/unbelievable-note.jpg",
  "sourceSize": [
   1280,
   670
  ],
  "frame": [
   1000,
   1000
  ],
  "corners": [
   [
    691,
    56
   ],
   [
    1224,
    61
   ],
   [
    1226,
    591
   ],
   [
    692,
    591
   ]
  ]
 },
 "neo-comfort-14": {
  "asset": "/assets/artwork-hires/neo-comfort-14-2bd529ff6293.webp",
  "sourceSize": [
   1662,
   1601
  ],
  "frame": [
   1000,
   1000
  ],
  "corners": [
   [
    273,
    166
   ],
   [
    1432,
    177
   ],
   [
    1498,
    1388
   ],
   [
    216,
    1388
   ]
  ]
 },
 "healing-basics-4-8384634f": {
  "asset": "/assets/artwork-hires/healing-basics-4-gold-reference.webp",
  "sourceSize": [
   1000,
   870
  ],
  "frame": [
   1000,
   870
  ],
  "corners": [
   [
    25,
    0
   ],
   [
    969,
    0
   ],
   [
    998,
    860
   ],
   [
    1,
    861
   ]
  ]
 },
 "conception-460af379": {
  "asset": "/assets/catalog/conception-460af379.jpg",
  "sourceSize": [
   920,
   920
  ],
  "frame": [
   660,
   1000
  ],
  "corners": [
   [
    201,
    94
   ],
   [
    678,
    82
   ],
   [
    789,
    793
   ],
   [
    124,
    796
   ]
  ]
 },
 "inspiration-box-cbff62eb": {
  "asset": "/assets/catalog/inspiration-box-cbff62eb.jpg",
  "sourceSize": [
   920,
   920
  ],
  "frame": [
   660,
   1000
  ],
  "corners": [
   [
    189,
    75
   ],
   [
    694,
    61
   ],
   [
    795,
    820
   ],
   [
    111,
    823
   ]
  ]
 },
 "90s-heritage-pt-1-a9d5378d": {
  "asset": "/assets/catalog/90s-heritage-pt-1-a9d5378d.jpg",
  "sourceSize": [
   920,
   920
  ],
  "frame": [
   1000,
   1000
  ],
  "corners": [
   [
    136,
    94
   ],
   [
    782,
    97
   ],
   [
    882,
    777
   ],
   [
    36,
    778
   ]
  ]
 },
 "give-me-a-break-7d1ad41b": {
  "asset": "/assets/catalog/give-me-a-break-live-at-la-marchal-front.jpeg",
  "sourceSize": [
   480,
   360
  ],
  "frame": [
   480,
   345
  ],
  "corners": [
   [
    0,
    8
   ],
   [
    480,
    8
   ],
   [
    480,
    353
   ],
   [
    0,
    353
   ]
  ]
 },
 "blend-source-cb5a9802": {
  "asset": "/assets/catalog/blend-source-1996-reference.jpg",
  "sourceSize": [
   384,
   600
  ],
  "frame": [
   640,
   1000
  ],
  "corners": [
   [
    15,
    26
   ],
   [
    373,
    25
   ],
   [
    371,
    584
   ],
   [
    16,
    585
   ]
  ]
 },
 "higher-level-vol-1-4c1fc873": {
  "asset": "/assets/catalog/higher-level-mixed-tape-vol-1-1996-reference.jpg",
  "sourceSize": [
   1200,
   1200
  ],
  "frame": [
   700,
   1000
  ],
  "corners": [
   [
    201,
    68
   ],
   [
    909,
    74
   ],
   [
    935,
    1134
   ],
   [
    136,
    1123
   ]
  ]
 },
 "guideline-46f62598": {
  "asset": "/assets/catalog/guideline-cassette-original.png",
  "sourceSize": [
   270,
   360
  ],
  "frame": [
   640,
   1000
  ],
  "corners": [
   [
    35,
    27
   ],
   [
    236,
    26
   ],
   [
    236,
    339
   ],
   [
    41,
    341
   ]
  ]
 },
 "mighty-90-s-beatlogy-vol-4-4852e686": {
  "asset": "/assets/catalog/mighty-90-s-beatlogy-vol-4-4852e686.jpg",
  "sourceSize": [
   920,
   920
  ],
  "frame": [
   1000,
   1000
  ],
  "corners": [
   [
    180,
    181
   ],
   [
    748,
    180
   ],
   [
    812,
    733
   ],
   [
    106,
    732
   ]
  ]
 },
 "higher-level-vol-3-1cbb1e1d": {
  "asset": "/assets/catalog/higher-level-vol-3-1cbb1e1d.jpg",
  "sourceSize": [
   920,
   920
  ],
  "frame": [
   1560,
   1000
  ],
  "corners": [
   [
    105,
    187
   ],
   [
    820,
    188
   ],
   [
    829,
    646
   ],
   [
    101,
    647
   ]
  ]
 },
 "r-b-joint-day-night-5a79df08": {
  "asset": "/assets/artwork/r-b-joint-day-night-5a79df08-a81c328d9746.webp",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   218,
   294
  ],
  "corners": [
   [
    10,
    1
   ],
   [
    228,
    1
   ],
   [
    228,
    295
   ],
   [
    10,
    295
   ]
  ]
 },
 "end-of-summer-1999-raw-rip-from-original-cassette-tape-ad2278b4": {
  "asset": "/assets/artwork/end-of-summer-1999-raw-rip-from-original-cassette-tape-ad2278b4-b37f289f00db.webp",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   263,
   250
  ],
  "corners": [
   [
    24,
    49
   ],
   [
    287,
    49
   ],
   [
    287,
    299
   ],
   [
    24,
    299
   ]
  ]
 },
 "substream-8400a912": {
  "asset": "/assets/artwork/substream-8400a912-3d243fc749de.webp",
  "sourceSize": [
   150,
   150
  ],
  "frame": [
   144,
   145
  ],
  "corners": [
   [
    3,
    3
   ],
   [
    147,
    3
   ],
   [
    147,
    148
   ],
   [
    3,
    148
   ]
  ]
 },
 "four-mat-studio-03252003-39ec13b4": {
  "asset": "/assets/artwork/four-mat-studio-03252003-39ec13b4-f5b39c451c3f.webp",
  "sourceSize": [
   200,
   200
  ],
  "frame": [
   180,
   152
  ],
  "corners": [
   [
    2,
    23
   ],
   [
    182,
    23
   ],
   [
    182,
    175
   ],
   [
    2,
    175
   ]
  ]
 },
 "four-mat-studio-05152003-feeb778a": {
  "asset": "/assets/artwork/four-mat-studio-05152003-feeb778a-0d8845c8a0ef.webp",
  "sourceSize": [
   200,
   200
  ],
  "frame": [
   174,
   148
  ],
  "corners": [
   [
    26,
    26
   ],
   [
    200,
    26
   ],
   [
    200,
    174
   ],
   [
    26,
    174
   ]
  ]
 },
 "maintain-the-focus-104638e9": {
  "asset": "/assets/artwork/maintain-the-focus-104638e9-535c177a2918.webp",
  "sourceSize": [
   200,
   200
  ],
  "frame": [
   198,
   190
  ],
  "corners": [
   [
    1,
    6
   ],
   [
    199,
    6
   ],
   [
    199,
    196
   ],
   [
    1,
    196
   ]
  ]
 },
 "four-mat-studio-04302004-fb87c02d": {
  "asset": "/assets/artwork/four-mat-studio-04302004-fb87c02d-0044c9b4cfbc.webp",
  "sourceSize": [
   200,
   200
  ],
  "frame": [
   185,
   149
  ],
  "corners": [
   [
    15,
    26
   ],
   [
    200,
    26
   ],
   [
    200,
    175
   ],
   [
    15,
    175
   ]
  ]
 },
 "smooth-operator-ef572605": {
  "asset": "/assets/artwork/smooth-operator-ef572605-e729dfd85636.webp",
  "sourceSize": [
   298,
   300
  ],
  "frame": [
   205,
   287
  ],
  "corners": [
   [
    39,
    6
   ],
   [
    244,
    6
   ],
   [
    244,
    293
   ],
   [
    39,
    293
   ]
  ]
 },
 "output-studio-09112009-08536b6d": {
  "asset": "/assets/artwork/output-studio-09112009-08536b6d-972b2aade8fb.webp",
  "sourceSize": [
   200,
   200
  ],
  "frame": [
   191,
   150
  ],
  "corners": [
   [
    8,
    30
   ],
   [
    199,
    30
   ],
   [
    199,
    180
   ],
   [
    8,
    180
   ]
  ]
 },
 "blues-blues-8e432ce8": {
  "asset": "/assets/artwork/blues-blues-8e432ce8-c5d918067fda.webp",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   283,
   261
  ],
  "corners": [
   [
    17,
    19
   ],
   [
    300,
    19
   ],
   [
    300,
    280
   ],
   [
    17,
    280
   ]
  ]
 },
 "september-chill-204241b1": {
  "asset": "/assets/artwork/september-chill-204241b1-190f8554d470.webp",
  "sourceSize": [
   200,
   200
  ],
  "frame": [
   168,
   167
  ],
  "corners": [
   [
    14,
    28
   ],
   [
    182,
    28
   ],
   [
    182,
    195
   ],
   [
    14,
    195
   ]
  ]
 },
 "beatstrumental-contemporary-vol-1-890a4631": {
  "asset": "/assets/artwork/beatstrumental-contemporary-vol-1-890a4631-ac617c9c65f5.webp",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   247,
   240
  ],
  "corners": [
   [
    30,
    60
   ],
   [
    277,
    60
   ],
   [
    277,
    300
   ],
   [
    30,
    300
   ]
  ]
 },
 "jipang-beats-28a42637": {
  "asset": "/assets/artwork/jipang-beats-28a42637-48f3169ab682.jpg",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   300,
   257
  ],
  "corners": [
   [
    0,
    21
   ],
   [
    300,
    21
   ],
   [
    300,
    278
   ],
   [
    0,
    278
   ]
  ]
 },
 "beatstrumental-contemporary-vol-2-74acd5bd": {
  "asset": "/assets/artwork/beatstrumental-contemporary-vol-2-74acd5bd-d628a369415e.webp",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   270,
   270
  ],
  "corners": [
   [
    15,
    26
   ],
   [
    285,
    26
   ],
   [
    285,
    296
   ],
   [
    15,
    296
   ]
  ]
 },
 "healing-basics-4-5-9bb00519": {
  "asset": "/assets/artwork/healing-basics-4-5-9bb00519-24fd7f523d93.webp",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   265,
   264
  ],
  "corners": [
   [
    16,
    29
   ],
   [
    281,
    29
   ],
   [
    281,
    293
   ],
   [
    16,
    293
   ]
  ]
 },
 "winter-madness-2c0a96d3": {
  "asset": "/assets/artwork/winter-madness-2c0a96d3-f71fdbe00ce3.webp",
  "sourceSize": [
   500,
   500
  ],
  "frame": [
   412,
   410
  ],
  "corners": [
   [
    44,
    90
   ],
   [
    456,
    90
   ],
   [
    456,
    500
   ],
   [
    44,
    500
   ]
  ]
 },
 "mighty-90-s-beatlogy-vol-3-adc19845": {
  "asset": "/assets/artwork/mighty-90-s-beatlogy-vol-3-adc19845-ff459625145f.webp",
  "sourceSize": [
   300,
   300
  ],
  "frame": [
   243,
   245
  ],
  "corners": [
   [
    30,
    53
   ],
   [
    273,
    53
   ],
   [
    273,
    298
   ],
   [
    30,
    298
   ]
  ]
 }
};
fronts["healing-basics-2-fbcbbf85-royal"]={"asset":"/assets/artwork-hires/healing-basics-2-royal-834dd4fa.avif","sourceSize":[920,920],"frame":[1000,1000],"corners":[[141,106],[766,109],[888,747],[36,755]]};
fronts["mix-6b92bb98"]={"asset":"/assets/artwork-hires/mix-6b92bb98-case-4fb8166fb80f.jpg","sourceSize":[1080,764],"frame":[890,566],"corners":[[94,107],[978,102],[984,662],[91,671]]};
fronts["onsen-mix-2-cded8db3"]={"asset":"/assets/artwork-hires/onsen-mix-2-cded8db3-royal-807c8db144a5.png","sourceSize":[1222,1280],"frame":[1000,1000],"corners":[[118,134],[1088,128],[1168,1127],[52,1127]]};
fronts["the-beatles-beatlogy-78463b84"]={"asset":"/assets/artwork-hires/the-beatles-beatlogy-78463b84-royal-544d7dfc42df.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[269,310],[1526,322],[1745,1448],[77,1459]]};
fronts["night-shift-keep-in-music-project-vol-1-d1681259"]={"asset":"/assets/artwork-hires/night-shift-keep-in-music-project-vol-1-d1681259-royal-cfc77a99ad37.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[270,194],[1536,194],[1713,1512],[117,1518]]};
fronts["90s-heritage-pt-2-217c55d6"]={"asset":"/assets/artwork-hires/90s-heritage-pt-2-217c55d6-royal-9a294c70c44b.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[277,216],[1499,214],[1712,1504],[70,1510]]};
fronts["part-time-rockers-9b25991f"]={"asset":"/assets/artwork-hires/part-time-rockers-9b25991f-royal-e3e349b0243e.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[263,315],[1544,298],[1720,1431],[105,1448]]};
fronts["ichiro-trademark-sound-mix-535ac59d"]={"asset":"/assets/artwork-hires/ichiro-trademark-sound-mix-535ac59d-naoyaman-9c59eb6f5483.jpg","sourceSize":[300,300],"frame":[270,270],"corners":[[31,16],[299,16],[299,286],[31,286]]};
fronts["no-school-rules-9b99c6ec"]={"asset":"/assets/artwork-hires/no-school-rules-9b99c6ec-royal-81876a36e64e.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[316,212],[1471,218],[1693,1488],[101,1502]]};
fronts["steps-979cfabc"]={"asset":"/assets/artwork-hires/steps-979cfabc-royal-af393dc09e52.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[314,308],[1500,301],[1651,1539],[179,1541]]};
fronts["melting-body-music-vol-3-ea752f0b"]={"asset":"/assets/artwork-hires/melting-body-music-vol-3-ea752f0b-royal-24118455bd31.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[279,210],[1569,191],[1739,1542],[142,1551]]};
fronts["matte-plants-selected-mixed-by-dj-kiyo-3982341c"]={"asset":"/assets/artwork-hires/matte-plants-selected-mixed-by-dj-kiyo-3982341c-royal-6d14e7fc5fbe.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[273,217],[1553,202],[1754,1583],[80,1584]]};
fronts["high-school-high-251cab16"]={"asset":"/assets/artwork-hires/high-school-high-251cab16-royal-1d8c82f2d0b9.jpg","sourceSize":[1800,1800],"frame":[650,1000],"corners":[[502,187],[1292,191],[1401,1465],[431,1474]]};
delete fronts["four-mat-studio-04302004-fb87c02d"];
delete fronts["four-mat-studio-03252003-39ec13b4"];
delete fronts["four-mat-studio-05152003-feeb778a"];
delete fronts["output-studio-09112009-08536b6d"];
for (const front of Object.values(fronts)) front.transform=projectJacket(front);
window.KIYO_ARTWORK_FRONTS=fronts;
})();
