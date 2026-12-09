import type {
  PriceActionAnalysis,
  SmartMoneyAnalysis,
  SmcElementLocation,
} from '../../src/types/chartAnalyst';
import {
  roundPrice,
  type OhlcvCandle,
  type SwingPivot,
  type TechnicalSnapshot,
} from './nativeTechnicalEngine';

export interface NativeSmcOutput {
  smcAnalysis: SmartMoneyAnalysis;
  bosEvents: Array<{ direction: 'bullish' | 'bearish'; price: number; noteAr: string; detectedAt: string }>;
  chochEvents: Array<{ direction: 'bullish' | 'bearish'; price: number; noteAr: string; detectedAt: string }>;
  supplyZones: PriceActionAnalysis['supplyZones'];
  demandZones: PriceActionAnalysis['demandZones'];
  liquiditySweepNoteAr: string | null;
  stopHuntNoteAr: string | null;
}

function getExpectedTfMs(timeframe: string): number {
  const tf = String(timeframe || 'H1').toUpperCase();
  if (tf === 'M1' || tf === '1M') return 60_000;
  if (tf === 'M5' || tf === '5M') return 5 * 60_000;
  if (tf === 'M15' || tf === '15M') return 15 * 60_000;
  if (tf === 'M30' || tf === '30M') return 30 * 60_000;
  if (tf === 'H1' || tf === '1H') return 60 * 60_000;
  if (tf === 'H4' || tf === '4H') return 4 * 60 * 60_000;
  if (tf === 'DAILY' || tf === 'D1' || tf === '1D') return 24 * 60 * 60_000;
  if (tf === 'WEEKLY' || tf === 'W1' || tf === '1W') return 7 * 24 * 60 * 60_000;
  return 30 * 24 * 60 * 60_000;
}

function makeZone(
  category: SmcElementLocation['category'],
  low: number,
  high: number,
  direction: 'bullish' | 'bearish' | 'neutral',
  status: NonNullable<SmcElementLocation['status']>,
  timeframe: string,
  detectedTs: number,
  validationStatus: string,
  locationAr: string
): SmcElementLocation {
  const minP = roundPrice(Math.min(low, high));
  const maxP = roundPrice(Math.max(low, high));
  return {
    category,
    minPrice: minP,
    maxPrice: maxP,
    midPrice: roundPrice((minP + maxP) / 2),
    direction,
    status,
    timeframe,
    detectedAt: new Date(detectedTs).toISOString(),
    validationStatus,
    locationAr,
  };
}

/**
 * Detect Fair Value Gaps strictly between contiguous session candles, classifying mitigation status.
 */
function detectFairValueGaps(
  candles: OhlcvCandle[],
  atr: number,
  timeframe: string,
  expectedTfMs: number
): SmcElementLocation[] {
  const out: SmcElementLocation[] = [];
  const start = Math.max(1, candles.length - 85);
  const maxSessionGapMs = expectedTfMs * 3.5;

  for (let i = start; i < candles.length - 1; i++) {
    const cPrev = candles[i - 1];
    const cMid = candles[i];
    const cNext = candles[i + 1];

    // Skip weekend or overnight opening gaps so session closes are never mislabeled as FVGs
    if (cMid.timestamp - cPrev.timestamp > maxSessionGapMs || cNext.timestamp - cMid.timestamp > maxSessionGapMs) {
      continue;
    }

    const midBody = cMid.close - cMid.open;
    const isBullGap = cPrev.high < cNext.low && midBody > 0.25 * atr && cNext.low - cPrev.high >= 0.08 * atr;
    const isBearGap = cPrev.low > cNext.high && -midBody > 0.25 * atr && cPrev.low - cNext.high >= 0.08 * atr;

    if (!isBullGap && !isBearGap) continue;

    const minP = isBullGap ? cPrev.high : cNext.high;
    const maxP = isBullGap ? cNext.low : cPrev.low;
    const midP = (minP + maxP) / 2;

    let status: NonNullable<SmcElementLocation['status']> = 'unmitigated';
    for (let k = i + 2; k < candles.length; k++) {
      const fwd = candles[k];
      if (isBullGap) {
        if (fwd.low <= minP) {
          status = 'mitigated';
          break;
        }
        if (fwd.low <= maxP) {
          status = fwd.low <= midP ? 'partially_mitigated' : 'partially_mitigated';
        }
      } else {
        if (fwd.high >= maxP) {
          status = 'mitigated';
          break;
        }
        if (fwd.high >= minP) {
          status = 'partially_mitigated';
        }
      }
    }

    const dir = isBullGap ? 'bullish' : 'bearish';
    out.push(
      makeZone(
        'FVG',
        minP,
        maxP,
        dir,
        status,
        timeframe,
        cMid.timestamp,
        `validated_3bar_${status}`,
        `فجوة قيمة عادلة ${dir === 'bullish' ? 'شرائية (Bullish FVG)' : 'بيعية (Bearish FVG)'} [${roundPrice(minP)}–${roundPrice(maxP)}] (${status})`
      )
    );
  }

  // Prefer unmitigated & partially mitigated FVGs plus up to 2 recent mitigated for history
  const active = out.filter((z) => z.status !== 'mitigated').slice(-4);
  const recentMitigated = out.filter((z) => z.status === 'mitigated').slice(-1);
  return [...active, ...recentMitigated];
}

/**
 * Walk confirmed fractal swings & candle closes to emit BOS and CHoCH events.
 */
function detectStructureEvents(candles: OhlcvCandle[], swings: SwingPivot[]): {
  bosEvents: NativeSmcOutput['bosEvents'];
  chochEvents: NativeSmcOutput['chochEvents'];
} {
  const bosEvents: NativeSmcOutput['bosEvents'] = [];
  const chochEvents: NativeSmcOutput['chochEvents'] = [];
  if (swings.length < 3 || candles.length < 10) return { bosEvents, chochEvents };

  const highs = swings.filter((s) => s.type === 'high');
  const lows = swings.filter((s) => s.type === 'low');
  if (!highs.length || !lows.length) return { bosEvents, chochEvents };

  let regime: 'bullish' | 'bearish' =
    highs[highs.length - 1].index > lows[lows.length - 1].index ? 'bullish' : 'bearish';

  let refHigh = highs[0];
  let refLow = lows[0];

  for (let i = Math.min(refHigh.index, refLow.index) + 1; i < candles.length; i++) {
    // Advance confirmed swing references whose confirmation window has passed
    for (const s of swings) {
      if (s.index + 2 === i) {
        if (s.type === 'high') refHigh = s;
        else refLow = s;
      }
    }

    const c = candles[i];
    if (c.close > refHigh.price) {
      const tsIso = new Date(c.timestamp).toISOString();
      if (regime === 'bearish') {
        chochEvents.push({
          direction: 'bullish',
          price: roundPrice(refHigh.price),
          noteAr: `تغير سلوك صاعد (CHoCH) باختراق القمة ${roundPrice(refHigh.price)}`,
          detectedAt: tsIso,
        });
        regime = 'bullish';
      } else {
        bosEvents.push({
          direction: 'bullish',
          price: roundPrice(refHigh.price),
          noteAr: `كسر هيكل صاعد (Bullish BOS) أعلى ${roundPrice(refHigh.price)}`,
          detectedAt: tsIso,
        });
      }
      // Raise reference high to avoid duplicate triggers on successive bars
      refHigh = { ...refHigh, price: c.high, index: i, timestamp: c.timestamp };
    } else if (c.close < refLow.price) {
      const tsIso = new Date(c.timestamp).toISOString();
      if (regime === 'bullish') {
        chochEvents.push({
          direction: 'bearish',
          price: roundPrice(refLow.price),
          noteAr: `تغير سلوك هابط (CHoCH) بكسر القاع ${roundPrice(refLow.price)}`,
          detectedAt: tsIso,
        });
        regime = 'bearish';
      } else {
        bosEvents.push({
          direction: 'bearish',
          price: roundPrice(refLow.price),
          noteAr: `كسر هيكل هابط (Bearish BOS) أسفل ${roundPrice(refLow.price)}`,
          detectedAt: tsIso,
        });
      }
      refLow = { ...refLow, price: c.low, index: i, timestamp: c.timestamp };
    }
  }

  return {
    bosEvents: bosEvents.slice(-4),
    chochEvents: chochEvents.slice(-3),
  };
}

/**
 * Detect Order Blocks preceding displacement moves and promote violated ones into Mitigation Blocks.
 */
function detectOrderAndMitigationBlocks(
  candles: OhlcvCandle[],
  atr: number,
  timeframe: string
): { orderBlocks: SmcElementLocation[]; mitigationBlocks: SmcElementLocation[] } {
  const orderBlocks: SmcElementLocation[] = [];
  const mitigationBlocks: SmcElementLocation[] = [];
  const start = Math.max(4, candles.length - 85);

  for (let i = start; i < candles.length - 2; i++) {
    const c = candles[i];
    const disp1Bull = candles[i + 1].close - c.open;
    const disp2Bull = candles[i + 2].close - c.open;
    const isBullDisplacement =
      c.close < c.open && Math.max(disp1Bull, disp2Bull) >= atr * 1.1 && candles[i + 1].close > candles[i + 1].open;

    const disp1Bear = c.open - candles[i + 1].close;
    const disp2Bear = c.open - candles[i + 2].close;
    const isBearDisplacement =
      c.close > c.open && Math.max(disp1Bear, disp2Bear) >= atr * 1.1 && candles[i + 1].close < candles[i + 1].open;

    if (!isBullDisplacement && !isBearDisplacement) continue;

    const minP = c.low;
    const maxP = c.high;

    // Avoid near-duplicate blocks covering essentially the same candle price band
    const duplicate = [...orderBlocks, ...mitigationBlocks].some(
      (b) => Math.abs(b.midPrice - (minP + maxP) / 2) <= atr * 0.25
    );
    if (duplicate) continue;

    if (isBullDisplacement) {
      let touched = false;
      let violated = false;
      let violatedTs = c.timestamp;
      for (let k = i + 2; k < candles.length; k++) {
        if (candles[k].low <= maxP && candles[k].close >= minP) touched = true;
        if (candles[k].close < minP) {
          violated = true;
          violatedTs = candles[k].timestamp;
          break;
        }
      }
      if (violated) {
        // Former Bullish OB broken downward becomes a Bearish Mitigation Block if price stays below
        const lastClose = candles[candles.length - 1].close;
        if (lastClose <= maxP) {
          mitigationBlocks.push(
            makeZone(
              'MITIGATION_BLOCK',
              minP,
              maxP,
              'bearish',
              'active',
              timeframe,
              violatedTs,
              'flipped_from_violated_bullish_ob',
              `بلوك تخفيف بيعي (Mitigation Block) بعد كسر طلب سابق [${roundPrice(minP)}–${roundPrice(maxP)}]`
            )
          );
        }
      } else {
        const status = touched ? 'active' : 'unmitigated';
        orderBlocks.push(
          makeZone(
            'BULLISH_OB',
            minP,
            maxP,
            'bullish',
            status,
            timeframe,
            c.timestamp,
            `validated_displacement_${status}`,
            `أوردر بلوك شرائي [${roundPrice(minP)}–${roundPrice(maxP)}] (${status === 'unmitigated' ? 'غير مُعاد اختباره' : 'مُفعّل'})`
          )
        );
      }
    } else if (isBearDisplacement) {
      let touched = false;
      let violated = false;
      let violatedTs = c.timestamp;
      for (let k = i + 2; k < candles.length; k++) {
        if (candles[k].high >= minP && candles[k].close <= maxP) touched = true;
        if (candles[k].close > maxP) {
          violated = true;
          violatedTs = candles[k].timestamp;
          break;
        }
      }
      if (violated) {
        const lastClose = candles[candles.length - 1].close;
        if (lastClose >= minP) {
          mitigationBlocks.push(
            makeZone(
              'MITIGATION_BLOCK',
              minP,
              maxP,
              'bullish',
              'active',
              timeframe,
              violatedTs,
              'flipped_from_violated_bearish_ob',
              `بلوك تخفيف شرائي (Mitigation Block) بعد اختراق عرض سابق [${roundPrice(minP)}–${roundPrice(maxP)}]`
            )
          );
        }
      } else {
        const status = touched ? 'active' : 'unmitigated';
        orderBlocks.push(
          makeZone(
            'BEARISH_OB',
            minP,
            maxP,
            'bearish',
            status,
            timeframe,
            c.timestamp,
            `validated_displacement_${status}`,
            `أوردر بلوك بيعي [${roundPrice(minP)}–${roundPrice(maxP)}] (${status === 'unmitigated' ? 'غير مُعاد اختباره' : 'مُفعّل'})`
          )
        );
      }
    }
  }

  return {
    orderBlocks: orderBlocks.slice(-4),
    mitigationBlocks: mitigationBlocks.slice(-2),
  };
}

/**
 * Detect Equal Highs, Equal Lows, and recent Liquidity Sweeps against prior swing extremes.
 */
function detectLiquidityPatterns(
  candles: OhlcvCandle[],
  swings: SwingPivot[],
  atr: number,
  timeframe: string
): {
  liquidityElements: SmcElementLocation[];
  sweepNoteAr: string | null;
  stopHuntNoteAr: string | null;
} {
  const liquidityElements: SmcElementLocation[] = [];
  const tol = Math.max(candles[candles.length - 1].close * 0.0004, atr * 0.18);

  // Equal Highs (resting BSL)
  const highs = swings.filter((s) => s.type === 'high').slice(-10);
  for (let i = 0; i < highs.length; i++) {
    for (let j = i + 1; j < highs.length; j++) {
      if (Math.abs(highs[i].price - highs[j].price) <= tol && highs[j].index - highs[i].index >= 3) {
        const minP = Math.min(highs[i].price, highs[j].price);
        const maxP = Math.max(highs[i].price, highs[j].price);
        const closedAbove = candles.slice(highs[j].index + 1).some((c) => c.close > maxP);
        if (!closedAbove && !liquidityElements.some((l) => l.category === 'EQUAL_HIGHS' && Math.abs(l.midPrice - maxP) <= tol)) {
          liquidityElements.push(
            makeZone(
              'EQUAL_HIGHS',
              minP,
              maxP,
              'bearish',
              'active',
              timeframe,
              highs[j].timestamp,
              'resting_bsl_pool',
              `قمم متساوية وسيولة شرائية متراكمة (Equal Highs / BSL) عند ${roundPrice(maxP)}`
            )
          );
        }
      }
    }
  }

  // Equal Lows (resting SSL)
  const lows = swings.filter((s) => s.type === 'low').slice(-10);
  for (let i = 0; i < lows.length; i++) {
    for (let j = i + 1; j < lows.length; j++) {
      if (Math.abs(lows[i].price - lows[j].price) <= tol && lows[j].index - lows[i].index >= 3) {
        const minP = Math.min(lows[i].price, lows[j].price);
        const maxP = Math.max(lows[i].price, lows[j].price);
        const closedBelow = candles.slice(lows[j].index + 1).some((c) => c.close < minP);
        if (!closedBelow && !liquidityElements.some((l) => l.category === 'EQUAL_LOWS' && Math.abs(l.midPrice - minP) <= tol)) {
          liquidityElements.push(
            makeZone(
              'EQUAL_LOWS',
              minP,
              maxP,
              'bullish',
              'active',
              timeframe,
              lows[j].timestamp,
              'resting_ssl_pool',
              `قيعان متساوية وسيولة بيعية متراكمة (Equal Lows / SSL) عند ${roundPrice(minP)}`
            )
          );
        }
      }
    }
  }

  // Liquidity Sweeps in last 22 candles
  let sweepNoteAr: string | null = null;
  let stopHuntNoteAr: string | null = null;
  const recentStart = Math.max(5, candles.length - 22);
  for (let k = candles.length - 1; k >= recentStart; k--) {
    const c = candles[k];
    const priorLows = swings.filter((s) => s.type === 'low' && s.index + 2 < k);
    for (const pl of priorLows.slice(-5)) {
      if (c.low < pl.price - atr * 0.02 && c.close > pl.price) {
        const z = makeZone(
          'LIQUIDITY_SWEEP',
          c.low,
          pl.price,
          'bullish',
          'swept',
          timeframe,
          c.timestamp,
          'wick_sweep_rejection_up',
          `سحب سيولة سفلية (SSL Sweep) أسفل ${pl.price} حتى ${roundPrice(c.low)} ثم إغلاق ارتدادي أعلى المستوى`
        );
        liquidityElements.push(z);
        sweepNoteAr = z.locationAr;
        stopHuntNoteAr = `تم رصد اصطياد سيولة أسفل القاع ${pl.price} مع رفض سعري صاعد.`;
        break;
      }
    }
    const priorHighs = swings.filter((s) => s.type === 'high' && s.index + 2 < k);
    for (const ph of priorHighs.slice(-5)) {
      if (c.high > ph.price + atr * 0.02 && c.close < ph.price) {
        const z = makeZone(
          'LIQUIDITY_SWEEP',
          ph.price,
          c.high,
          'bearish',
          'swept',
          timeframe,
          c.timestamp,
          'wick_sweep_rejection_down',
          `سحب سيولة علوية (BSL Sweep) أعلى ${ph.price} حتى ${roundPrice(c.high)} ثم إغلاق رافض أسفل المستوى`
        );
        liquidityElements.push(z);
        if (!sweepNoteAr) sweepNoteAr = z.locationAr;
        if (!stopHuntNoteAr) stopHuntNoteAr = `تم رصد اصطياد سيولة أعلى القمة ${ph.price} مع ارتداد هابط.`;
        break;
      }
    }
    if (liquidityElements.filter((e) => e.category === 'LIQUIDITY_SWEEP').length >= 2) break;
  }

  return {
    liquidityElements: liquidityElements.slice(-6),
    sweepNoteAr,
    stopHuntNoteAr,
  };
}

/**
 * Detect unmitigated Supply and Demand zones built from compact base candles before strong impulse.
 */
function detectSupplyDemandZones(candles: OhlcvCandle[], atr: number, timeframe: string): {
  smcZones: SmcElementLocation[];
  supplyZones: PriceActionAnalysis['supplyZones'];
  demandZones: PriceActionAnalysis['demandZones'];
} {
  const smcZones: SmcElementLocation[] = [];
  const supplyZones: PriceActionAnalysis['supplyZones'] = [];
  const demandZones: PriceActionAnalysis['demandZones'] = [];
  const start = Math.max(2, candles.length - 80);

  for (let i = start; i < candles.length - 3; i++) {
    const base = candles[i];
    const baseRange = base.high - base.low;
    if (baseRange > atr * 0.9 || baseRange <= 0) continue;

    const moveAfter = candles[i + 2].close - base.high;
    const dropAfter = base.low - candles[i + 2].close;

    if (moveAfter >= atr * 1.15) {
      const violated = candles.slice(i + 2).some((c) => c.close < base.low);
      if (!violated && demandZones.length < 3) {
        const minP = roundPrice(base.low);
        const maxP = roundPrice(Math.max(base.open, base.close));
        const reason = `منطقة طلب مؤسسية (Demand Base) [${minP}–${maxP}] قبل موجة اندفاع صاعدة`;
        demandZones.push({ minPrice: minP, maxPrice: maxP, strength: 'High', reasonAr: reason });
        smcZones.push(
          makeZone('DEMAND_ZONE', minP, maxP, 'bullish', 'unmitigated', timeframe, base.timestamp, 'unviolated_demand', reason)
        );
      }
    } else if (dropAfter >= atr * 1.15) {
      const violated = candles.slice(i + 2).some((c) => c.close > base.high);
      if (!violated && supplyZones.length < 3) {
        const minP = roundPrice(Math.min(base.open, base.close));
        const maxP = roundPrice(base.high);
        const reason = `منطقة عرض مؤسسية (Supply Base) [${minP}–${maxP}] قبل موجة هبوط حادة`;
        supplyZones.push({ minPrice: minP, maxPrice: maxP, strength: 'High', reasonAr: reason });
        smcZones.push(
          makeZone('SUPPLY_ZONE', minP, maxP, 'bearish', 'unmitigated', timeframe, base.timestamp, 'unviolated_supply', reason)
        );
      }
    }
  }

  return { smcZones, supplyZones, demandZones };
}

/**
 * Full deterministic Smart Money Concepts detection over real market OHLCV series.
 */
export function runNativeSmcAnalysis(
  candles: OhlcvCandle[],
  technical: TechnicalSnapshot,
  timeframe: string
): NativeSmcOutput {
  const atr = technical.atr14.value ?? Math.max(technical.currentPrice * 0.004, (technical.visibleHigh - technical.visibleLow) / 14);
  const expectedTfMs = getExpectedTfMs(timeframe);

  const fvgZones = detectFairValueGaps(candles, atr, timeframe, expectedTfMs);
  const { bosEvents, chochEvents } = detectStructureEvents(candles, technical.swings);
  const { orderBlocks, mitigationBlocks } = detectOrderAndMitigationBlocks(candles, atr, timeframe);
  const { liquidityElements, sweepNoteAr, stopHuntNoteAr } = detectLiquidityPatterns(
    candles,
    technical.swings,
    atr,
    timeframe
  );
  const { smcZones: sdZones, supplyZones, demandZones } = detectSupplyDemandZones(candles, atr, timeframe);

  const elements: SmcElementLocation[] = [
    ...fvgZones,
    ...orderBlocks,
    ...mitigationBlocks,
    ...liquidityElements,
    ...sdZones,
  ];

  const dealingSlice = candles.slice(-80);
  const rangeHigh = roundPrice(Math.max(...dealingSlice.map((c) => c.high)));
  const rangeLow = roundPrice(Math.min(...dealingSlice.map((c) => c.low)));
  const eq = roundPrice((rangeHigh + rangeLow) / 2);

  let currentZonePosition: SmartMoneyAnalysis['currentZonePosition'] = 'equilibrium';
  if (rangeHigh > rangeLow) {
    const pct = (technical.currentPrice - rangeLow) / (rangeHigh - rangeLow);
    if (pct >= 0.56) currentZonePosition = 'premium';
    else if (pct <= 0.44) currentZonePosition = 'discount';
  }

  const posAr =
    currentZonePosition === 'premium'
      ? 'منطقة علاوة بيعية (Premium > 50%)'
      : currentZonePosition === 'discount'
      ? 'منطقة خصم شرائية (Discount < 50%)'
      : 'منطقة توازن سعري (Equilibrium ~50%)';

  const summaryAr = elements.length
    ? `رصد ${elements.length} منطقة SMC حقيقية بحدود سعرية دقيقة على فريم ${timeframe} (FVG: ${fvgZones.length}, OB/Mitigation: ${
        orderBlocks.length + mitigationBlocks.length
      }, Liquidity/Pools: ${liquidityElements.length}, Supply/Demand: ${sdZones.length}) — التموضع الحالي: ${posAr}.`
    : `السعر يتداول في ${posAr} ضمن النطاق ${rangeLow}–${rangeHigh} دون فجوات أو كتل أوامر غير مختبرة حديثة على فريم ${timeframe}.`;

  return {
    smcAnalysis: {
      elements,
      premiumZone: rangeHigh > eq ? { minPrice: eq, maxPrice: rangeHigh } : null,
      discountZone: eq > rangeLow ? { minPrice: rangeLow, maxPrice: eq } : null,
      equilibriumPrice: eq,
      currentZonePosition,
      summaryAr,
    },
    bosEvents,
    chochEvents,
    supplyZones,
    demandZones,
    liquiditySweepNoteAr: sweepNoteAr,
    stopHuntNoteAr,
  };
}
