/**
 * Lot 2B — injection de graphiques Excel natifs (DrawingML / OOXML)
 * dans un buffer .xlsx produit par ExcelJS.
 *
 * ExcelJS 4.x ne crée pas de charts : on ajoute chartN.xml + drawing
 * après coup. Les graphiques s’ouvrent nativement dans Excel / LibreOffice.
 */

const JSZip = require("jszip");

function xmlEscape(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * @param {{
 *   title: string;
 *   type: "col"|"line"|"bar";
 *   categoriesSheet: string;
 *   categoriesRange: string;
 *   series: Array<{ name: string; valuesSheet: string; valuesRange: string }>;
 *   valueAxis?: { min?: number; max?: number; numFmt?: string };
 * }} spec
 */
function buildChartXml(spec) {
  const chartType = spec.type === "line" ? "lineChart" : "barChart";
  const grouping =
    spec.type === "line"
      ? ""
      : `<c:grouping val="clustered"/><c:overlap val="0"/>`;
  const barDir =
    spec.type === "bar"
      ? `<c:barDir val="bar"/>`
      : spec.type === "line"
        ? ""
        : `<c:barDir val="col"/>`;

  const cats = `
          <c:cat>
            <c:strRef>
              <c:f>${xmlEscape(spec.categoriesSheet)}!${xmlEscape(spec.categoriesRange)}</c:f>
            </c:strRef>
          </c:cat>`;

  const seriesXml = (spec.series || [])
    .map((ser, idx) => {
      return `
        <c:ser>
          <c:idx val="${idx}"/>
          <c:order val="${idx}"/>
          <c:tx>
            <c:v>${xmlEscape(ser.name)}</c:v>
          </c:tx>
          ${cats}
          <c:val>
            <c:numRef>
              <c:f>${xmlEscape(ser.valuesSheet)}!${xmlEscape(ser.valuesRange)}</c:f>
            </c:numRef>
          </c:val>
        </c:ser>`;
    })
    .join("");

  const inner =
    spec.type === "line"
      ? `<c:lineChart>
          <c:grouping val="standard"/>
          ${seriesXml}
          <c:marker val="1"/>
          <c:axId val="10"/>
          <c:axId val="20"/>
        </c:lineChart>`
      : `<c:${chartType}>
          ${barDir}
          ${grouping}
          ${seriesXml}
          <c:axId val="10"/>
          <c:axId val="20"/>
        </c:${chartType}>`;

  const axis = spec.valueAxis || {};
  const hasMin = Number.isFinite(Number(axis.min));
  const hasMax = Number.isFinite(Number(axis.max));
  const scalingParts = [`<c:orientation val="minMax"/>`];
  if (hasMax) scalingParts.push(`<c:max val="${Number(axis.max)}"/>`);
  if (hasMin) scalingParts.push(`<c:min val="${Number(axis.min)}"/>`);
  const numFmtXml = axis.numFmt
    ? `<c:numFmt formatCode="${xmlEscape(axis.numFmt)}" sourceLinked="0"/>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr>
              <a:defRPr sz="1200" b="1">
                <a:solidFill><a:srgbClr val="5B21B6"/></a:solidFill>
              </a:defRPr>
            </a:pPr>
            <a:r>
              <a:rPr lang="fr-FR" sz="1200" b="1"/>
              <a:t>${xmlEscape(spec.title)}</a:t>
            </a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:plotArea>
      <c:layout/>
      ${inner}
      <c:catAx>
        <c:axId val="10"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:axPos val="b"/>
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="20"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="20"/>
        <c:scaling>${scalingParts.join("")}</c:scaling>
        <c:axPos val="l"/>
        <c:majorGridlines/>
        ${numFmtXml}
        <c:tickLblPos val="nextTo"/>
        <c:crossAx val="10"/>
      </c:valAx>
    </c:plotArea>
    <c:legend>
      <c:legendPos val="b"/>
      <c:overlay val="0"/>
    </c:legend>
    <c:plotVisOnly val="1"/>
  </c:chart>
</c:chartSpace>`;
}

function buildDrawingXml(chartRelId, fromCol, fromRow) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">
  <xdr:twoCellAnchor>
    <xdr:from>
      <xdr:col>${fromCol}</xdr:col><xdr:colOff>0</xdr:colOff>
      <xdr:row>${fromRow}</xdr:row><xdr:rowOff>0</xdr:rowOff>
    </xdr:from>
    <xdr:to>
      <xdr:col>${fromCol + 8}</xdr:col><xdr:colOff>0</xdr:colOff>
      <xdr:row>${fromRow + 14}</xdr:row><xdr:rowOff>0</xdr:rowOff>
    </xdr:to>
    <xdr:graphicFrame>
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="2" name="Chart"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm>
        <a:off x="0" y="0"/>
        <a:ext cx="0" cy="0"/>
      </xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart r:id="${chartRelId}"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`;
}

/**
 * @param {Buffer} xlsxBuffer
 * @param {Array<{
 *   sheetName: string;
 *   title: string;
 *   type: "col"|"line"|"bar";
 *   categoriesRange: string;
 *   series: Array<{ name: string; valuesRange: string }>;
 *   anchor?: { col: number; row: number };
 * }>} charts
 * @returns {Promise<{ buffer: Buffer; injected: string[] }>}
 */
async function injectNativeCharts(xlsxBuffer, charts = []) {
  const zip = await JSZip.loadAsync(xlsxBuffer);
  const injected = [];
  if (!charts.length) {
    const out = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
    return { buffer: out, injected };
  }

  let contentTypes = await zip.file("[Content_Types].xml").async("string");
  if (!contentTypes.includes("chart+xml")) {
    contentTypes = contentTypes.replace(
      "</Types>",
      `<Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>
<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
</Types>`,
    );
  }

  // Map sheet name → path
  const wbXml = await zip.file("xl/workbook.xml").async("string");
  const wbRels = await zip.file("xl/_rels/workbook.xml.rels").async("string");
  const sheetIdByName = new Map();
  const sheetRe =
    /<sheet[^>]*name="([^"]+)"[^>]*r:id="(rId\d+)"[^>]*\/>/g;
  let m;
  while ((m = sheetRe.exec(wbXml))) {
    sheetIdByName.set(m[1], m[2]);
  }
  const targetByRid = new Map();
  const relRe =
    /<Relationship[^>]*Id="(rId\d+)"[^>]*Target="([^"]+)"[^>]*\/>/g;
  while ((m = relRe.exec(wbRels))) {
    targetByRid.set(m[1], m[2].replace(/^\//, ""));
  }

  let chartIndex = 0;
  let drawingIndex = 0;

  for (const chart of charts) {
    const rid = sheetIdByName.get(chart.sheetName);
    if (!rid) continue;
    let target = targetByRid.get(rid);
    if (!target) continue;
    if (!target.startsWith("xl/")) target = `xl/${target.replace(/^\.\//, "")}`;
    const sheetPath = target.replace(/\\/g, "/");
    const sheetFile = zip.file(sheetPath);
    if (!sheetFile) continue;

    chartIndex += 1;
    drawingIndex += 1;
    const chartPath = `xl/charts/chart${chartIndex}.xml`;
    const drawingPath = `xl/drawings/drawing${drawingIndex}.xml`;
    const drawingRelsPath = `xl/drawings/_rels/drawing${drawingIndex}.xml.rels`;
    const sheetRelsPath = sheetPath.replace(
      /xl\/worksheets\/(sheet\d+)\.xml$/,
      "xl/worksheets/_rels/$1.xml.rels",
    );

    const chartXml = buildChartXml({
      title: chart.title,
      type: chart.type || "col",
      categoriesSheet: chart.sheetName,
      categoriesRange: chart.categoriesRange,
      series: (chart.series || []).map((s) => ({
        name: s.name,
        valuesSheet: chart.sheetName,
        valuesRange: s.valuesRange,
      })),
      valueAxis: chart.valueAxis,
    });
    zip.file(chartPath, chartXml);

    const chartRelId = "rId1";
    zip.file(
      drawingPath,
      buildDrawingXml(
        chartRelId,
        chart.anchor?.col ?? 6,
        chart.anchor?.row ?? 1,
      ),
    );
    zip.file(
      drawingRelsPath,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="${chartRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${chartIndex}.xml"/>
</Relationships>`,
    );

    // Content types overrides
    if (!contentTypes.includes(`/xl/charts/chart${chartIndex}.xml`)) {
      contentTypes = contentTypes.replace(
        "</Types>",
        `<Override PartName="/xl/charts/chart${chartIndex}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
<Override PartName="/xl/drawings/drawing${drawingIndex}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
</Types>`,
      );
    }

    // Sheet drawing relationship
    let sheetRels = "";
    const existingRels = zip.file(sheetRelsPath);
    if (existingRels) {
      sheetRels = await existingRels.async("string");
    } else {
      sheetRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
</Relationships>`;
    }
    const drawRid = `rIdChart${drawingIndex}`;
    if (!sheetRels.includes(`drawing${drawingIndex}.xml`)) {
      sheetRels = sheetRels.replace(
        "</Relationships>",
        `<Relationship Id="${drawRid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${drawingIndex}.xml"/>
</Relationships>`,
      );
    }
    zip.file(sheetRelsPath, sheetRels);

    let sheetXml = await sheetFile.async("string");
    if (!sheetXml.includes("drawing")) {
      if (sheetXml.includes("</worksheet>")) {
        sheetXml = sheetXml.replace(
          "</worksheet>",
          `<drawing r:id="${drawRid}"/></worksheet>`,
        );
      }
      // ensure r namespace on worksheet
      if (!sheetXml.includes('xmlns:r=')) {
        sheetXml = sheetXml.replace(
          "<worksheet ",
          '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
        );
      }
    }
    zip.file(sheetPath, sheetXml);
    injected.push(`${chart.sheetName}:${chart.title}`);
  }

  zip.file("[Content_Types].xml", contentTypes);
  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
  return { buffer, injected };
}

/**
 * Vérifie la présence de parties chart dans un xlsx.
 * @param {Buffer} xlsxBuffer
 */
async function listNativeCharts(xlsxBuffer) {
  const zip = await JSZip.loadAsync(xlsxBuffer);
  return Object.keys(zip.files).filter((p) => /^xl\/charts\/chart\d+\.xml$/.test(p));
}

module.exports = {
  injectNativeCharts,
  listNativeCharts,
  buildChartXml,
};
