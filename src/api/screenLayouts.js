function seq(start, end, pad = 2) {
  const arr = [];
  const step = start <= end ? 1 : -1;
  for (let n = start; step > 0 ? n <= end : n >= end; n += step) {
    arr.push(pad > 0 ? String(n).padStart(pad, '0') : String(n));
  }
  return arr;
}

/**
 * Seat row blocks use `null` for empty spacer cells (aisles/offsets)
 * and strings for seat labels.
 */
export const SHENOYS_LAYOUTS = {
  'Screen 1': {
    screenName: 'Screen 1',
    format: '4K ATMOS',
    totalSeats: 214,
    tiers: [
      {
        name: 'LOUNGE SOFA',
        price: 350.01,
        rows: [
          { label: 'A', cells: [null, null, null, null, null, null, null, null, null, '03', '04', '05', '06', '07', '08', '09'] },
          { label: 'B', cells: [null, '01', '02', '03', '04', '05', '06', null, null, '07', '08', '09', '10', '11', '12', '13'] },
          { label: 'C', cells: ['01', '02', '03', '04', '05', '06', '07', null, null, '08', '09', '10', '11', '12', '13', '14'] }
        ]
      },
      {
        name: 'DIAMOND',
        price: 250,
        rows: [
          { label: 'A', cells: [null, '01', '02', ...Array(19).fill(null)] },
          { label: 'D', cells: [null, ...seq(1, 10), null, null, ...seq(11, 19)] },
          { label: 'E', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'F', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'G', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'H', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'I', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'J', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'K', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'L', cells: [...seq(1, 11), null, null, ...seq(12, 20)] },
          { label: 'M', cells: [null, ...seq(1, 10), null, null, ...seq(11, 19)] }
        ]
      }
    ],
    defaultSold: [
      'LOUNGE SOFA-A-03', 'LOUNGE SOFA-A-04',
      'LOUNGE SOFA-B-01', 'LOUNGE SOFA-B-02', 'LOUNGE SOFA-B-03', 'LOUNGE SOFA-B-04', 'LOUNGE SOFA-B-05', 'LOUNGE SOFA-B-06',
      'LOUNGE SOFA-B-07', 'LOUNGE SOFA-B-08', 'LOUNGE SOFA-B-09', 'LOUNGE SOFA-B-10', 'LOUNGE SOFA-B-11',
      'LOUNGE SOFA-C-01', 'LOUNGE SOFA-C-02', 'LOUNGE SOFA-C-03', 'LOUNGE SOFA-C-04', 'LOUNGE SOFA-C-05', 'LOUNGE SOFA-C-06', 'LOUNGE SOFA-C-07',
      'LOUNGE SOFA-C-08', 'LOUNGE SOFA-C-09'
    ]
  },

  'Screen 2': {
    screenName: 'Screen 2',
    format: '4K ATMOS',
    totalSeats: 247,
    tiers: [
      {
        name: 'LOUNGE SOFA',
        price: 300,
        rows: [
          { label: 'A', cells: [null, null, ...seq(1, 7), null, null] },
          { label: 'B', cells: [null, null, ...seq(1, 8), null] },
          { label: 'C', cells: [null, null, ...seq(1, 9)] }
        ]
      },
      {
        name: 'DIAMOND',
        price: 200.01,
        rows: [
          { label: 'B', cells: [...Array(16).fill(null), ...seq(9, 18)] },
          { label: 'C', cells: [...Array(15).fill(null), ...seq(10, 20)] },
          { label: 'D', cells: [...seq(1, 13), null, null, ...seq(14, 24)] },
          { label: 'E', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'F', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'G', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'H', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'I', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'J', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'K', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'L', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] },
          { label: 'M', cells: [null, ...seq(1, 12), null, null, ...seq(13, 22)] }
        ]
      }
    ],
    defaultSold: [
      'LOUNGE SOFA-B-07', 'LOUNGE SOFA-B-08',
      'LOUNGE SOFA-C-01', 'LOUNGE SOFA-C-02', 'LOUNGE SOFA-C-03', 'LOUNGE SOFA-C-08', 'LOUNGE SOFA-C-09',
      'DIAMOND-B-09', 'DIAMOND-B-10', 'DIAMOND-B-11', 'DIAMOND-B-12', 'DIAMOND-B-15', 'DIAMOND-B-16'
    ]
  },

  'Screen 3': {
    screenName: 'Screen 3',
    format: '4K DOLBY 7.1',
    totalSeats: 71,
    tiers: [
      {
        name: 'DIAMOND',
        price: 200.01,
        rows: [
          { label: 'A', cells: [...seq(1, 8, 0), null, null, null] },
          { label: 'B', cells: [...seq(1, 10, 0), null] },
          { label: 'C', cells: [...seq(1, 10, 0), null] },
          { label: 'D', cells: [...seq(1, 10, 0), null] },
          { label: 'E', cells: [...seq(1, 11, 0)] },
          { label: 'F', cells: [...seq(1, 11, 0)] },
          { label: 'G', cells: [...seq(1, 11, 0)] }
        ]
      }
    ],
    defaultSold: ['DIAMOND-C-5', 'DIAMOND-C-6']
  },

  'Screen 4': {
    screenName: 'Screen 4',
    format: '4K 3D DOLBY',
    totalSeats: 114,
    tiers: [
      {
        name: 'LOUNGE SOFA +3D',
        price: 330,
        rows: [
          { label: 'A', cells: [...seq(1, 10, 0)] },
          { label: 'B', cells: [...seq(1, 4, 0), null, null, ...seq(5, 8, 0)] },
          { label: 'C', cells: [...seq(1, 4, 0), null, null, ...seq(5, 8, 0)] }
        ]
      },
      {
        name: 'DIAMOND+3D',
        price: 230.01,
        rows: [
          { label: 'D', cells: [...seq(1, 11, 0)] },
          { label: 'E', cells: [...seq(1, 11, 0)] },
          { label: 'F', cells: [...seq(1, 11, 0)] },
          { label: 'G', cells: [...seq(1, 11, 0)] },
          { label: 'H', cells: [...seq(1, 11, 0)] },
          { label: 'I', cells: [...seq(1, 11, 0)] },
          { label: 'J', cells: [...seq(1, 11, 0)] },
          { label: 'K', cells: [...seq(1, 11, 0)] }
        ]
      }
    ],
    defaultSold: [
      'LOUNGE SOFA +3D-A-1', 'LOUNGE SOFA +3D-A-2', 'LOUNGE SOFA +3D-A-4', 'LOUNGE SOFA +3D-A-5', 'LOUNGE SOFA +3D-A-6', 'LOUNGE SOFA +3D-A-7', 'LOUNGE SOFA +3D-A-8', 'LOUNGE SOFA +3D-A-9', 'LOUNGE SOFA +3D-A-10',
      'LOUNGE SOFA +3D-C-3', 'LOUNGE SOFA +3D-C-4', 'LOUNGE SOFA +3D-C-5',
      'DIAMOND+3D-D-1', 'DIAMOND+3D-D-2', 'DIAMOND+3D-D-7', 'DIAMOND+3D-D-8', 'DIAMOND+3D-D-9', 'DIAMOND+3D-D-10', 'DIAMOND+3D-D-11',
      'DIAMOND+3D-E-5', 'DIAMOND+3D-E-6', 'DIAMOND+3D-F-6', 'DIAMOND+3D-F-7',
      'DIAMOND+3D-G-4', 'DIAMOND+3D-G-5', 'DIAMOND+3D-G-6', 'DIAMOND+3D-G-7', 'DIAMOND+3D-G-8', 'DIAMOND+3D-G-9', 'DIAMOND+3D-G-10'
    ]
  },

  'Screen 5': {
    screenName: 'Screen 5',
    format: 'LUXE RECLINER +3D',
    totalSeats: 68,
    tiers: [
      {
        name: 'LUXE RECLINER +3D',
        price: 380.01,
        rows: [
          { label: 'F', cells: [...Array(8).fill(null), ...seq(5, 1, 0), null] },
          { label: 'E', cells: [...seq(12, 7, 0), null, null, ...seq(6, 1, 0), null] },
          { label: 'D', cells: [...seq(13, 8, 0), null, null, ...seq(7, 1, 0)] },
          { label: 'C', cells: [...seq(13, 8, 0), null, null, ...seq(7, 1, 0)] },
          { label: 'B', cells: [...seq(13, 8, 0), null, null, ...seq(7, 1, 0)] },
          { label: 'A', cells: [...seq(12, 7, 0), null, null, ...seq(6, 1, 0), null] }
        ]
      }
    ],
    defaultSold: [
      'LUXE RECLINER +3D-F-5', 'LUXE RECLINER +3D-F-4', 'LUXE RECLINER +3D-F-3',
      'LUXE RECLINER +3D-E-8', 'LUXE RECLINER +3D-E-7', 'LUXE RECLINER +3D-E-6', 'LUXE RECLINER +3D-E-5',
      'LUXE RECLINER +3D-D-9', 'LUXE RECLINER +3D-D-8', 'LUXE RECLINER +3D-D-7', 'LUXE RECLINER +3D-D-6', 'LUXE RECLINER +3D-D-5',
      'LUXE RECLINER +3D-C-7', 'LUXE RECLINER +3D-A-3'
    ]
  }
};
//