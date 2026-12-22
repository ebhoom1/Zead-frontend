const ROW_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function buildRowLabel(index) {
  if (index < ROW_LETTERS.length) return ROW_LETTERS[index];
  const first = ROW_LETTERS[Math.floor(index / ROW_LETTERS.length) - 1] || 'A';
  const second = ROW_LETTERS[index % ROW_LETTERS.length];
  return `${first}${second}`;
}

function median(values, fallback = 0) {
  if (!values || values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function detectBackgroundRgb(rgba, width, height) {
  const buckets = new Map();
  const xStart = Math.floor(width * 0.12);
  const xEnd = Math.ceil(width * 0.88);
  const yStart = Math.floor(height * 0.12);
  const yEnd = Math.ceil(height * 0.88);
  const stepX = Math.max(1, Math.floor((xEnd - xStart) / 60));
  const stepY = Math.max(1, Math.floor((yEnd - yStart) / 60));

  for (let y = yStart; y < yEnd; y += stepY) {
    for (let x = xStart; x < xEnd; x += stepX) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const qr = Math.round(r / 12) * 12;
      const qg = Math.round(g / 12) * 12;
      const qb = Math.round(b / 12) * 12;
      const key = `${qr},${qg},${qb}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.count += 1;
        existing.sumR += r;
        existing.sumG += g;
        existing.sumB += b;
      } else {
        buckets.set(key, { count: 1, sumR: r, sumG: g, sumB: b });
      }
    }
  }

  let best = null;
  for (const item of buckets.values()) {
    if (!best || item.count > best.count) best = item;
  }
  if (!best) return { r: 255, g: 255, b: 255 };
  return {
    r: Math.round(best.sumR / best.count),
    g: Math.round(best.sumG / best.count),
    b: Math.round(best.sumB / best.count)
  };
}

/**
 * Pure RGBA pixel analyzer that extracts seat boxes, horizontal rows,
 * aisle gaps, and vertical section tiers from a rasterized seat map.
 */
export function extractSeatGridFromRgba(rgba, width, height) {
  if (!rgba || width < 20 || height < 20) {
    return { tiers: [], boxes: [], totalSeats: 0, width, height };
  }

  const bg = detectBackgroundRgb(rgba, width, height);
  const totalPixels = width * height;
  const fg = new Uint8Array(totalPixels);

  for (let i = 0; i < totalPixels; i += 1) {
    const p = i * 4;
    const alpha = rgba[p + 3];
    if (alpha < 20) continue;
    const dr = Math.abs(rgba[p] - bg.r);
    const dg = Math.abs(rgba[p + 1] - bg.g);
    const db = Math.abs(rgba[p + 2] - bg.b);
    if (dr + dg + db > 28 || Math.max(dr, dg, db) > 14) {
      fg[i] = 1;
    }
  }

  const visited = new Uint8Array(totalPixels);
  const stack = new Int32Array(totalPixels);
  const rawComponents = [];

  for (let start = 0; start < totalPixels; start += 1) {
    if (!fg[start] || visited[start]) continue;

    let top = 0;
    stack[top++] = start;
    visited[start] = 1;

    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let area = 0;

    while (top > 0) {
      const idx = stack[--top];
      const y = Math.floor(idx / width);
      const x = idx - y * width;

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      area += 1;

      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        const rowOffset = ny * width;
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const nIdx = rowOffset + nx;
          if (fg[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            stack[top++] = nIdx;
          }
        }
      }
    }

    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    rawComponents.push({
      minX,
      maxX,
      minY,
      maxY,
      w: boxW,
      h: boxH,
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      area
    });
  }

  // Locate any wide bottom screen indicator bar so legend icons below it are excluded
  let screenBarTopY = height;
  for (const c of rawComponents) {
    if (c.w > width * 0.16 && c.h >= 6 && c.h <= height * 0.12 && c.cy > height * 0.55) {
      if (c.minY < screenBarTopY) {
        screenBarTopY = c.minY;
      }
    }
  }

  // Filter candidate square-ish seat components (excluding huge UI chrome and tiny speckles)
  const sized = rawComponents.filter((c) => {
    if (c.maxY >= screenBarTopY - 2) return false;
    if (c.w < 7 || c.h < 7 || c.area < 24) return false;
    if (c.w > width * 0.12 || c.h > height * 0.12) return false;
    const ratio = c.w / c.h;
    return ratio >= 0.58 && ratio <= 1.75;
  });

  if (sized.length === 0) {
    return { tiers: [], boxes: [], totalSeats: 0, width, height };
  }

  // Remove inner digit components strictly nested inside an outer seat box
  const byAreaDesc = [...sized].sort((a, b) => b.w * b.h - a.w * a.h);
  const outerBoxes = [];
  for (const cand of byAreaDesc) {
    const insideExisting = outerBoxes.some(
      (outer) =>
        cand.cx >= outer.minX + 1 &&
        cand.cx <= outer.maxX - 1 &&
        cand.cy >= outer.minY + 1 &&
        cand.cy <= outer.maxY - 1 &&
        cand.w < outer.w * 0.85 &&
        cand.h < outer.h * 0.85
    );
    if (!insideExisting) {
      outerBoxes.push(cand);
    }
  }

  // Find modal seat dimensions (2px quantized histogram) to ignore text/pill glyphs
  const sizeHist = new Map();
  for (const b of outerBoxes) {
    const qw = Math.round(b.w / 2) * 2;
    const qh = Math.round(b.h / 2) * 2;
    const key = `${qw}x${qh}`;
    const entry = sizeHist.get(key);
    if (entry) {
      entry.count += 1;
      entry.sumW += b.w;
      entry.sumH += b.h;
    } else {
      sizeHist.set(key, { count: 1, sumW: b.w, sumH: b.h });
    }
  }

  let modalSize = null;
  for (const entry of sizeHist.values()) {
    if (!modalSize || entry.count > modalSize.count) modalSize = entry;
  }

  const seatW = modalSize ? modalSize.sumW / modalSize.count : median(outerBoxes.map((b) => b.w), 20);
  const seatH = modalSize ? modalSize.sumH / modalSize.count : median(outerBoxes.map((b) => b.h), 20);

  const seatBoxes = outerBoxes.filter(
    (b) =>
      b.w >= seatW * 0.66 &&
      b.w <= seatW * 1.45 &&
      b.h >= seatH * 0.66 &&
      b.h <= seatH * 1.45
  );

  if (seatBoxes.length === 0) {
    return { tiers: [], boxes: [], totalSeats: 0, width, height };
  }

  // Group into horizontal rows by center Y
  const sortedByY = [...seatBoxes].sort((a, b) => a.cy - b.cy);
  const rowClusters = [];
  for (const box of sortedByY) {
    const last = rowClusters[rowClusters.length - 1];
    if (last && Math.abs(box.cy - last.meanY) <= seatH * 0.5) {
      last.boxes.push(box);
      last.meanY = last.boxes.reduce((sum, item) => sum + item.cy, 0) / last.boxes.length;
    } else {
      rowClusters.push({ meanY: box.cy, boxes: [box] });
    }
  }

  // Drop tiny stray header/digit rows (e.g. 2-icon buttons when main rows have >= 6 seats)
  const denseCounts = rowClusters.filter((r) => r.boxes.length >= 3).map((r) => r.boxes.length);
  const medianRowCount = median(denseCounts, 0);
  const minBoxesPerRow = medianRowCount >= 6 ? 3 : 2;

  const candidateRows = rowClusters
    .filter((r) => r.boxes.length >= minBoxesPerRow)
    .map((r) => ({
      meanY: r.meanY,
      boxes: [...r.boxes].sort((a, b) => a.cx - b.cx)
    }));

  if (candidateRows.length === 0) {
    return { tiers: [], boxes: seatBoxes, totalSeats: 0, width, height };
  }

  // Estimate horizontal seat pitch from adjacent boxes in each row
  const dxSamples = [];
  for (const r of candidateRows) {
    for (let i = 1; i < r.boxes.length; i += 1) {
      const dx = r.boxes[i].cx - r.boxes[i - 1].cx;
      if (dx >= seatW * 0.85 && dx <= seatW * 1.75) {
        dxSamples.push(dx);
      }
    }
  }
  const colPitch = median(dxSamples, seatW * 1.2);

  // Filter out far-right/far-left isolated non-seat UI badges using dense row bounds
  const wideRows = candidateRows.filter((r) => r.boxes.length >= Math.max(3, medianRowCount * 0.4));
  const boundRows = wideRows.length > 0 ? wideRows : candidateRows;
  const coreMinCx = Math.min(...boundRows.map((r) => r.boxes[0].cx)) - colPitch * 0.6;
  const coreMaxCx = Math.max(...boundRows.map((r) => r.boxes[r.boxes.length - 1].cx)) + colPitch * 0.6;

  const validRows = candidateRows
    .map((r) => ({
      meanY: r.meanY,
      boxes: r.boxes.filter((b) => b.cx >= coreMinCx && b.cx <= coreMaxCx)
    }))
    .filter((r) => r.boxes.length >= minBoxesPerRow);

  if (validRows.length === 0) {
    return { tiers: [], boxes: seatBoxes, totalSeats: 0, width, height };
  }

  const allBoxes = validRows.flatMap((r) => r.boxes);
  const minCx = Math.min(...allBoxes.map((b) => b.cx));

  // Build column-aligned boolean seat rows
  const gridRows = validRows.map((r) => {
    const cols = r.boxes.map((b) => Math.max(0, Math.round((b.cx - minCx) / colPitch)));
    return { meanY: r.meanY, cols, count: r.boxes.length };
  });

  const maxCol = Math.min(60, Math.max(...gridRows.flatMap((r) => r.cols)));

  // Split into sections/tiers based on larger vertical gaps between rows
  const dySamples = [];
  for (let i = 1; i < gridRows.length; i += 1) {
    const dy = gridRows[i].meanY - gridRows[i - 1].meanY;
    if (dy <= seatH * 2.2) dySamples.push(dy);
  }
  const rowPitch = median(dySamples, seatH * 1.3);
  const tierBreakGap = Math.max(rowPitch * 1.65, seatH * 2.15);

  const tierGroups = [];
  for (let i = 0; i < gridRows.length; i += 1) {
    const r = gridRows[i];
    const prev = i > 0 ? gridRows[i - 1] : null;
    if (!prev || r.meanY - prev.meanY >= tierBreakGap) {
      tierGroups.push([r]);
    } else {
      tierGroups[tierGroups.length - 1].push(r);
    }
  }

  let globalRowIndex = 0;
  let totalSeats = 0;
  const tiers = tierGroups.map((group, tIdx) => {
    const rows = group.map((r) => {
      const label = buildRowLabel(globalRowIndex);
      globalRowIndex += 1;

      const occupied = new Set(r.cols);
      const rawCells = [];
      for (let c = 0; c <= maxCol; c += 1) {
        rawCells.push(occupied.has(c) ? true : null);
      }

      let seatNum = 1;
      const cells = rawCells.map((isSeat) => {
        if (!isSeat) return null;
        totalSeats += 1;
        const labelNum = String(seatNum).padStart(2, '0');
        seatNum += 1;
        return labelNum;
      });

      return { label, cells };
    });

    return {
      name: `SECTION ${tIdx + 1}`,
      price: 0,
      rows
    };
  });

  return {
    tiers,
    boxes: allBoxes,
    totalSeats,
    width,
    height
  };
}

/**
 * Re-number seat labels across all rows using Left->Right ('ltr') or Right->Left ('rtl').
 */
export function applyNumberingDirection(tiers = [], direction = 'ltr') {
  return tiers.map((tier) => ({
    ...tier,
    rows: (tier.rows || []).map((row) => {
      const seatCount = (row.cells || []).filter(Boolean).length;
      let cursor = direction === 'rtl' ? seatCount : 1;
      const cells = (row.cells || []).map((cell) => {
        if (!cell) return null;
        const value = String(cursor).padStart(2, '0');
        cursor += direction === 'rtl' ? -1 : 1;
        return value;
      });
      return { ...row, cells };
    })
  }));
}

/**
 * Browser helper: read an uploaded image File, detect seat boxes on an offscreen canvas,
 * and generate both the structured tiers and an annotated preview DataURL.
 */
export function extractSeatLayoutFromImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const src = reader.result;
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const maxDim = 1100;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(20, Math.round(img.width * scale));
        const height = Math.max(20, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const imageData = ctx.getImageData(0, 0, width, height);
        const result = extractSeatGridFromRgba(imageData.data, width, height);

        // Draw emerald detection boxes onto a copy for instant visual verification
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2;
        for (const box of result.boxes) {
          ctx.strokeRect(box.minX, box.minY, box.w, box.h);
        }
        const annotatedPreviewUrl = canvas.toDataURL('image/png');

        resolve({
          ...result,
          annotatedPreviewUrl
        });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
