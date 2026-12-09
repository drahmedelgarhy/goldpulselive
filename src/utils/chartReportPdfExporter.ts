import { AIAnalysisResult } from '../types/chartAnalyst';

function esc(val: any): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtPrice(val: number | null | undefined): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 'غير محدد';
  return val.toLocaleString('en-US', { maximumFractionDigits: 4 });
}

export function exportAnalysisToPdf(analysis: AIAnalysisResult): boolean {
  const confObj = analysis.evaluationMetrics?.analysisConfidence;
  const conf = typeof confObj === 'number' ? confObj : (confObj?.score ?? analysis.confidenceScore ?? 0);
  const qualObj = analysis.evaluationMetrics?.setupQuality;
  const quality = typeof qualObj === 'number' ? qualObj : (qualObj?.score ?? analysis.goldPulseScore ?? 0);
  const winProbObj = analysis.evaluationMetrics?.estimatedWinProbability;
  const winProbText =
    typeof winProbObj === 'number'
      ? `${winProbObj}%`
      : winProbObj?.probabilityPercent != null
      ? `${winProbObj.probabilityPercent}% (${winProbObj.sampleSize || 0} صفقة موثقة)`
      : winProbObj?.displayLabelAr ||
        winProbObj?.methodologyNoteAr ||
        'قيد المعايرة الإحصائية (أقل من 30 صفقة موثقة)';

  const sections = analysis.reportSections;
  const reportRows = sections
    ? [
        { title: '1. ملخص السوق', body: sections.marketSummaryAr },
        { title: '2. الاتجاه العام (Multi-Timeframe Bias)', body: sections.overallTrendAr },
        { title: '3. تحليل هيكل السوق (Market Structure)', body: sections.marketStructureAr },
        { title: '4. تحليل السيولة و SMC', body: sections.smartMoneyAnalysisAr },
        { title: '5. المؤشرات الفنية الفعالة', body: sections.technicalIndicatorsAr },
        { title: '6. استراتيجية الدخول المثالية', body: sections.entryStrategyAr },
        { title: '7. أهداف التداول ووقف الخسارة', body: sections.stopLossAndTargetsAr },
        { title: '8. إدارة المخاطر وتحديد حجم الصفقة', body: sections.riskManagementAr },
        { title: '9. السيناريوهات البديلة', body: sections.alternativeScenariosAr },
        { title: '10. القرار النهائي المحايد', body: sections.finalVerdictAr },
      ]
    : [
        { title: 'التقرير الفني العام', body: analysis.rationaleAr },
        { title: 'شروط الدخول والتفعيل', body: analysis.entryConditionsAr },
        { title: 'السيناريو البديل', body: analysis.alternativeScenarioAr },
        { title: 'شروط إلغاء الفكرة', body: analysis.invalidationDetailsAr },
      ];

  const mtfData = analysis.mtfAnalysis || analysis.multiTimeframe;
  const mtfRows = (mtfData?.frames || [])
    .map(
      (f: any) => `
      <tr>
        <td>${esc(f.timeframe)}</td>
        <td>${esc(f.source || mtfData?.sourceLabel || '-')}</td>
        <td>${esc(f.bias || f.trend)}</td>
        <td>${esc(f.structure || f.structureNoteAr)}</td>
        <td>${typeof f.ema20 === 'number' ? fmtPrice(f.ema20) : '-'}</td>
        <td>${typeof f.rsi14 === 'number' ? f.rsi14.toFixed(1) : '-'}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>GoldPulse Live AI Report - ${esc(analysis.pairSymbol)} (${esc(analysis.timeframe)})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: 'Cairo', Tahoma, sans-serif;
      background: #ffffff;
      color: #0f172a;
      line-height: 1.65;
    }
    .header {
      background: #060B14;
      color: #ffffff;
      padding: 18px 22px;
      border-radius: 12px;
      border-bottom: 3px solid #D4AF37;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 18px;
    }
    .brand { color: #D4AF37; font-size: 20px; font-weight: 900; }
    .meta { font-size: 12px; color: #CBD5E1; }
    .badge {
      padding: 6px 14px;
      border-radius: 8px;
      font-weight: 900;
      font-size: 15px;
      background: ${
        analysis.tradeType === 'BUY'
          ? '#10B981'
          : analysis.tradeType === 'SELL'
          ? '#EF4444'
          : '#F59E0B'
      };
      color: #ffffff;
    }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 18px; }
    .card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 12px 14px;
      background: #f8fafc;
      break-inside: avoid;
    }
    .card h4 { margin: 0 0 6px 0; font-size: 13px; color: #060B14; font-weight: 800; }
    .val { font-size: 18px; font-weight: 900; color: #060B14; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; break-inside: avoid; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: right; }
    th { background: #0B1324; color: #D4AF37; font-weight: 800; }
    .charts img { width: 100%; border-radius: 8px; border: 1px solid #94a3b8; max-height: 290px; object-fit: contain; background: #060B14; }
    .sec { border: 1px solid #e2e8f0; border-right: 4px solid #D4AF37; padding: 10px 14px; border-radius: 8px; margin-bottom: 10px; break-inside: avoid; }
    .sec-title { font-weight: 800; font-size: 13px; color: #0B1324; margin-bottom: 4px; }
    .sec-body { font-size: 12px; color: #334155; }
    .disclaimer { font-size: 11px; color: #475569; border-top: 1px dashed #cbd5e1; padding-top: 10px; margin-top: 16px; }
    @media print {
      body { padding: 10px; }
      .header, th { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">GoldPulse Live AI CHART ANALYST</div>
      <div class="meta">${esc(analysis.pairSymbol)} • الإطار الزمني: ${esc(analysis.timeframe)} • المصدر: ${esc(analysis.detectedSource || 'Chart Image')} • التاريخ: ${esc(new Date(analysis.timestamp).toLocaleString('ar-EG'))}</div>
    </div>
    <div class="badge">${esc(analysis.tradeType)} • R:R ${esc(analysis.riskRewardRatio || 'N/A')}</div>
  </div>

  <div class="grid-2 charts">
    <div class="card">
      <h4>الشارت المرسوم ذكياً (Smart Annotated)</h4>
      <img src="${esc(analysis.annotatedImageUrl || analysis.rawImageUrl)}" alt="Annotated Chart" />
    </div>
    <div class="card">
      <h4>الشارت الأصلي بدون تعديل (Original)</h4>
      <img src="${esc(analysis.rawImageUrl)}" alt="Original Chart" />
    </div>
  </div>

  <div class="grid-3">
    <div class="card">
      <h4>1. ثقة قراءة البيانات (Analysis Confidence)</h4>
      <div class="val">${conf}%</div>
    </div>
    <div class="card">
      <h4>2. جودة إعداد الصفقة (Setup Quality)</h4>
      <div class="val">${quality}% (${esc(analysis.setupGrade)})</div>
    </div>
    <div class="card">
      <h4>3. الاحتمالية الإحصائية المقدرة</h4>
      <div class="val" style="font-size:13px;">${esc(winProbText)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>الاتجاه / القرار</th>
        <th>السعر الحالي / الدخول</th>
        <th>منطقة الدخول المثلى</th>
        <th>وقف الخسارة (SL)</th>
        <th>TP1</th>
        <th>TP2</th>
        <th>TP3</th>
        <th>العائد للمخاطرة</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>${esc(analysis.tradeType)}</strong></td>
        <td>${fmtPrice(analysis.optimalEntry)}</td>
        <td>${analysis.tradeSetup?.optimalEntryZone ? `${fmtPrice(analysis.tradeSetup.optimalEntryZone.min)} - ${fmtPrice(analysis.tradeSetup.optimalEntryZone.max)}` : fmtPrice(analysis.optimalEntry)}</td>
        <td style="color:#dc2626;font-weight:700;">${fmtPrice(analysis.stopLoss)}</td>
        <td style="color:#059669;font-weight:700;">${fmtPrice(analysis.takeProfit1)}</td>
        <td style="color:#059669;font-weight:700;">${fmtPrice(analysis.takeProfit2)}</td>
        <td style="color:#059669;font-weight:700;">${fmtPrice(analysis.takeProfit3)}</td>
        <td><strong>${esc(analysis.riskRewardRatio || 'N/A')}</strong></td>
      </tr>
    </tbody>
  </table>

  ${
    mtfRows
      ? `<table>
    <thead>
      <tr>
        <th>الإطار الزمني</th>
        <th>مصدر البيانات</th>
        <th>الاتجاه</th>
        <th>الهيكل</th>
        <th>EMA 20</th>
        <th>RSI 14</th>
      </tr>
    </thead>
    <tbody>${mtfRows}</tbody>
  </table>`
      : ''
  }

  ${reportRows
    .map(
      (r) => `
    <div class="sec">
      <div class="sec-title">${esc(r.title)}</div>
      <div class="sec-body">${esc(r.body)}</div>
    </div>`
    )
    .join('')}

  ${
    analysis.scenariosMatrix
      ? `<div class="grid-3">
    <div class="card"><h4>السيناريو الصاعد</h4><p style="font-size:11px">${esc(analysis.scenariosMatrix.bullish.summaryAr)}</p></div>
    <div class="card"><h4>السيناريو الهابط</h4><p style="font-size:11px">${esc(analysis.scenariosMatrix.bearish.summaryAr)}</p></div>
    <div class="card"><h4>السيناريو المحايد</h4><p style="font-size:11px">${esc(analysis.scenariosMatrix.neutral.summaryAr)}</p></div>
  </div>`
      : ''
  }

  <div class="disclaimer">
    تنويه مؤسسي: هذا التقرير لأغراض التحليل الفني والتعليم المالي فقط ولا يمثل نصيحة استثمارية ملزمة أو ضماناً لأرباح مستقبلية. التداول في الأسواق المالية ينطوي على مخاطر.
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1024,height=800');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
    }, 450);
    return true;
  }

  // Fallback hidden iframe print if popups are blocked
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => iframe.remove(), 2000);
    }, 450);
    return true;
  }
  iframe.remove();
  return false;
}
