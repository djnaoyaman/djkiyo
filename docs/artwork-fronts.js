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
 "r-b-joint-day-night-5a79df08-tape": {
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
fronts["healing-basics-46ed1093-royal"]={"asset":"/assets/artwork-hires/healing-basics-1-royal-0549be2d74d4.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[257,239],[1527,226],[1719,1542],[92,1560]]};
fronts["healing-basics-2-fbcbbf85-black"]={"asset":"/assets/artwork-hires/healing-basics-2-black-f6f565e88603.jpg","sourceSize":[300,298],"frame":[291,291],"corners":[[5,4],[296,4],[296,295],[5,295]]};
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
fronts["slum-village-j-dilla-a-k-a-jay-dee-mix-5eb4e267"]={"asset":"/assets/artwork-hires/slum-village-j-dilla-a-k-a-jay-dee-mix-5eb4e267-collection-63a1b9014074.jpg","sourceSize":[280,186],"frame":[188,185],"corners":[[0,0],[188,0],[188,185],[0,185]]};
fronts["once-upon-a-time-in-the-east-fbcbcf1e"]={"asset":"/assets/artwork-hires/once-upon-a-time-in-the-east-fbcbcf1e-collection-ac8c711ac0c2.jpg","sourceSize":[280,186],"frame":[600,600],"corners":[[75,4],[239,12],[215,181],[35,154]]};
fronts["heavysick-zero-10th-anniversary-live-mix-4b4ff86d"]={"asset":"/assets/artwork-hires/heavysick-zero-10th-anniversary-live-mix-4b4ff86d-collection-5fd4a1aab077.jpg","sourceSize":[280,186],"frame":[600,600],"corners":[[47,14],[229,14],[229,182],[47,182]]};
fronts["chill-out-jazzy-breaks-3b34fc77"]={"asset":"/assets/artwork-hires/chill-out-jazzy-breaks-3b34fc77-collection-1adc6c2e67ae.jpg","sourceSize":[280,186],"frame":[600,600],"corners":[[63,9],[231,12],[220,181],[31,154]]};
fronts["rotf-return-of-the-fat-030313-1-a993ef30"]={"asset":"/assets/artwork-hires/rotf-return-of-the-fat-030313-1-a993ef30-collection-98d1ac9c55ea.jpg","sourceSize":[280,186],"frame":[233,132],"corners":[[28,23],[261,23],[261,155],[28,155]]};
fronts["94-tape-21d339cb"]={"asset":"/assets/artwork-hires/94-tape-21d339cb-collection-a2d587d589b9.jpg","sourceSize":[280,186],"frame":[1000,638],"corners":[[109,95],[211,95],[222,165],[102,165]]};
fronts["beatstrumental-contemporary-vol-1-890a4631"]={"asset":"/assets/artwork-hires/beatstrumental-contemporary-vol-1-890a4631-royal-109c234d29b6.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[325,358],[1444,347],[1558,1525],[211,1524]]};
fronts["boot-leggin-dj-kiyo-remixes-c276466d"]={"asset":"/assets/artwork-hires/boot-leggin-dj-kiyo-remixes-c276466d-royal-a69e635bc13d.jpg","sourceSize":[1800,1800],"frame":[1350,1200],"corners":[[242,279],[1573,238],[1746,1505],[84,1519]]};
fronts["end-of-summer-1999-raw-rip-from-original-cassette-tape-ad2278b4"]={"asset":"/assets/artwork-hires/end-of-summer-1999-raw-rip-from-original-cassette-tape-ad2278b4-royal-5125452db16f.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[384,439],[1423,433],[1590,1517],[225,1521]]};
fronts["headgear-b72e4a57"]={"asset":"/assets/artwork-hires/headgear-b72e4a57-royal-1a928340d557.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[257,211],[1497,212],[1723,1504],[65,1523]]};
fronts["healing-basics-2-5-aae11b59-royal"]={"asset":"/assets/artwork-hires/healing-basics-2-5-aae11b59-royal-5fd111781f07.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[276,229],[1528,244],[1728,1530],[126,1544]]};
fronts["healing-basics-4-5-9bb00519"]={"asset":"/assets/artwork-hires/healing-basics-4-5-9bb00519-royal-6516e9b271dc.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[356,411],[1478,407],[1619,1591],[257,1607]]};
fronts["higher-level-vol-3-1cbb1e1d"]={"asset":"/assets/artwork-hires/higher-level-vol-3-1cbb1e1d-royal-3ae169a1836a.jpg","sourceSize":[1800,1800],"frame":[1560,1000],"corners":[[208,368],[1601,368],[1625,1264],[198,1267]]};
fronts["melting-body-music-vol-1-336fe7c3"]={"asset":"/assets/artwork-hires/melting-body-music-vol-1-336fe7c3-royal-fe181b92b111.jpg","sourceSize":[1800,1800],"frame":[1350,1200],"corners":[[283,273],[1515,271],[1662,1404],[144,1406]]};
fronts["melting-body-music-vol-2-bcb0312c"]={"asset":"/assets/artwork-hires/melting-body-music-vol-2-bcb0312c-royal-380abc32ee31.jpg","sourceSize":[1800,1800],"frame":[1350,1200],"corners":[[246,319],[1517,303],[1708,1475],[78,1472]]};
fronts["mighty-90-s-beatlogy-vol-3-adc19845"]={"asset":"/assets/artwork-hires/mighty-90-s-beatlogy-vol-3-adc19845-royal-9950e3d919bd.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[342,424],[1442,424],[1629,1581],[203,1592]]};
fronts["next-heritage-388448e3"]={"asset":"/assets/artwork-hires/next-heritage-388448e3-royal-13018f3e0a18.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[278,240],[1520,225],[1710,1559],[73,1540]]};
fronts["next-heritage-pt-2-4735f42e"]={"asset":"/assets/artwork-hires/next-heritage-pt-2-4735f42e-royal-71f6014b55a0.jpg","sourceSize":[1800,1800],"frame":[1320,1200],"corners":[[234,259],[1498,272],[1678,1460],[79,1472]]};
fronts["september-chill-204241b1"]={"asset":"/assets/artwork-hires/september-chill-204241b1-royal-fdbde2d3c35d.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[345,435],[1433,419],[1574,1564],[248,1582]]};
fronts["substream-8400a912"]={"asset":"/assets/artwork-hires/substream-8400a912-royal-e8fed82f148d.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[334,235],[1492,246],[1663,1416],[142,1401]]};
fronts["the-beatles-beatlogy-2-remixes-b5301d54"]={"asset":"/assets/artwork-hires/the-beatles-beatlogy-2-remixes-b5301d54-royal-a7fb10e43f43.jpg","sourceSize":[1800,1800],"frame":[1350,1200],"corners":[[225,242],[1593,253],[1771,1504],[96,1526]]};
fronts["the-boot-conductor-blend-exclusive-1994-2004-0fe1f157"]={"asset":"/assets/artwork-hires/the-boot-conductor-blend-exclusive-1994-2004-0fe1f157-royal-4d91e8240315.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[312,249],[1496,260],[1661,1493],[161,1489]]};
fronts["time-files-11493c46"]={"asset":"/assets/artwork-hires/time-files-11493c46-royal-3f6ea27f402e.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[344,409],[1447,403],[1609,1581],[206,1592]]};
fronts["we-re-yancey-children-dedicated-to-j-dilla-mix-vol-1-cf88d8c8"]={"asset":"/assets/artwork-hires/we-re-yancey-children-dedicated-to-j-dilla-mix-vol-1-cf88d8c8-royal-23063ac6e419.jpg","sourceSize":[1800,1800],"frame":[1200,1200],"corners":[[305,375],[1486,374],[1619,1639],[175,1639]]};
fronts["cisco-r-b-fair-98-760dbaaf"]={"asset":"/assets/artwork-hires/cisco-r-b-fair-98-760dbaaf-rnbsource-8f3a9e3e90fa.jpg","sourceSize":[868,1345],"frame":[800,1250],"corners":[[33,54],[831,51],[838,1305],[34,1302]]};
fronts["five-blunt-burning-side-a-db4863a5"]={"asset":"/assets/artwork-hires/five-blunt-burning-side-a-db4863a5-vol2-8d24965525cc.jpg","sourceSize":[810,1080],"frame":[650,410],"corners":[[89,269],[698,280],[736,654],[37,650]]};
fronts["instinct-rep-d91ef3b4"]={"asset":"/assets/artwork-hires/instinct-rep-d91ef3b4-troopers-b1a420cbe10f.jpg","sourceSize":[640,480],"frame":[550,350],"corners":[[42,57],[603,60],[600,409],[50,408]]};
fronts["multiplex-d0170485-front"]={"asset":"/assets/artwork-hires/multiplex-d0170485-troopers-6527b355e6e6.jpg","sourceSize":[480,640],"frame":[335,534],"corners":[[48,31],[378,37],[383,566],[47,576]]};
fronts["zacro-lounge-sampler-c7449986"]={"asset":"/assets/artwork-hires/zacro-lounge-sampler-c7449986-troopers-070e4bc15454.jpg","sourceSize":[640,480],"frame":[190,300],"corners":[[212,100],[384,42],[476,329],[267,384]]};
fronts["a-takahiro-morita-film-original-motion-picture-soundtrack-underground-broadcas-47112fcd"]={"asset":"/assets/artwork-hires/a-takahiro-morita-film-original-motion-picture-soundtrack-underground-broadcas-47112fcd-fesn-281a5db5ad95.png","sourceSize":[550,550],"frame":[482,425],"corners":[[34,63],[515,63],[515,487],[34,487]]};
fronts["fugumix-d4ad4f45"]={"asset":"/assets/artwork-hires/fugumix-d4ad4f45-fugu-00015f686ec1.jpg","sourceSize":[4032,3024],"frame":[1600,1600],"corners":[[429,426],[2273,450],[2253,2250],[416,2254]]};
fronts["through-the-seasons-be87a8d3"]={"asset":"/assets/artwork-hires/through-the-seasons-9d837f280ff3.jpeg","sourceSize":[2000,2020],"frame":[2000,2000],"corners":[[0,20],[2000,20],[2000,2020],[0,2020]]};
fronts["statik-selektah-trademarksound-series-vol-6-a81e78c6"]={"asset":"/assets/artwork-hires/statik-6-front-b7571f85474d.png","sourceSize":[1184,1280],"frame":[1000,1000],"corners":[[157,175],[1045,166],[1128,1107],[74,1108]]};
fronts["statik-selektah-trademarksound-series-vol-6-a81e78c6-back"]={"asset":"/assets/artwork-hires/statik-6-back-965d266265fe.png","sourceSize":[1800,1800],"frame":[1500,1500],"corners":[[241,220],[1534,215],[1741,1563],[34,1571]]};
fronts["pillow-talk-sleeve"]={"asset":"/assets/artwork-hires/pillow-talk-sleeve-a56e493da9de.jpeg","sourceSize":[1080,1036],"frame":[1548,1513],"corners":[[58,18],[1018,2],[1071,990],[27,991]]};
fronts["it-s-a-new-standard-of-the-underground-a6fb755f"]={"asset":"/assets/artwork-hires/up-above-booklet-33d783b35f0f.jpg","sourceSize":[1200,900],"corners":[[296,100],[1007,95],[1006,813],[289,796]],"frame":[714,702]};
fronts["it-s-a-new-standard-of-the-underground-a6fb755f-back"]={"asset":"/assets/artwork-hires/up-above-back-fef8f0277345.jpg","sourceSize":[1200,900],"corners":[[207,76],[1037,77],[1039,802],[177,777]],"frame":[846,720]};
fronts["good-vibes-only-b93684f6"]={"asset":"/assets/artwork-hires/good-vibes-only-belyni-6adcce318495.jpeg","sourceSize":[1080,1076],"frame":[1071,1071],"corners":[[5,1],[1077,0],[1073,1072],[2,1071]],"alt":"Good Vibes Only　上部にbelyniのシール、赤と黄の盤面"};
fronts["good-vibes-only-b93684f6-vinyl-magic"]={"asset":"/assets/artwork-hires/good-vibes-only-vinyl-magic-88aca3ff8d05.jpeg","sourceSize":[2000,1994],"frame":[1993,1993],"corners":[[5,2],[1999,0],[1995,1994],[3,1994]],"alt":"Good Vibes Only　上部にVINYL MAGICのシール、緑と黄の盤面"};
fronts["r-b-joint-day-night-5a79df08-original"]={"asset":"/assets/artwork-hires/day-night-4cd-photo-48282275ae62.jpeg","sourceSize":[810,1080],"frame":[603,817],"corners":[[119,110],[665,115],[719,918],[83,931]],"alt":"4CD版の実物を正面から見た表示"};
fronts["million-way-of-listen"]={"asset":"/assets/artwork-hires/million-way-of-listen-25b881a373bf.jpeg","sourceSize":[1080,938],"frame":[900,900],"corners":[[118,16],[1027,20],[1040,915],[128,922]],"alt":"MILLION WAY OF LISTEN　金色に細い線で描かれた模様とDULOの文字"};
fronts["billion-way-of-listen"]={"asset":"/assets/artwork-hires/billion-way-of-listen-c56e443bb469.jpeg","sourceSize":[810,1080],"frame":[900,900],"corners":[[124,242],[787,242],[777,909],[120,901]],"alt":"BILLION WAY OF LISTEN　金色の地に緑のペイズリー柄"};
for (const front of Object.values(fronts)) front.transform=projectJacket(front);
window.KIYO_ARTWORK_FRONTS=fronts;
})();
