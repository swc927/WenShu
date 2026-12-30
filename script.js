const FORM_WIDTH = 1491;
const FORM_HEIGHT = 1055;
const NAMES_PER_PAGE = 48;
const NAME_MAX_WIDTH = 205;
const FORM_BACKGROUND_COLOR = "#f2a7c3";
const PRINT_FONT_FAMILY =
  '"Kaiti SC", STKaiti, KaiTi, "KaiTi_GB2312", serif';
const SOURCE_PANEL_RANGES = [
  [0, 293],
  [294, 588],
  [589, 877],
  [878, 1159],
  [1161, FORM_WIDTH],
];
const PANEL_BOUNDARIES = [0, 298, 596, 895, 1193, FORM_WIDTH];
const ORIGINAL_BOX_CENTERS_X = [156, 441, 733, 1025];
const DECEASED_KEYWORDS = [
  "故",
  "已故",
  "仙逝",
  "往生",
  "众生",
  "眾生",
  "歷代",
  "历代",
  "祖宗",
  "祖先",
  "冤亲债主",
  "冤親債主",
  "sentient beings",
];

const boxCenters = {
  x: ORIGINAL_BOX_CENTERS_X.map((originalX, panelIndex) => {
    const [sourceStart, sourceEnd] = SOURCE_PANEL_RANGES[panelIndex];
    const destinationStart = PANEL_BOUNDARIES[panelIndex];
    const destinationEnd = PANEL_BOUNDARIES[panelIndex + 1];
    const positionWithinPanel =
      (originalX - sourceStart) / (sourceEnd - sourceStart);
    return (
      destinationStart +
      positionWithinPanel * (destinationEnd - destinationStart)
    );
  }),
  y: [73, 155, 238, 319, 402, 484, 566, 647, 729, 812, 894, 976],
};

const sampleNames = Array.from({ length: 24 }, (_, index) => "示例 " + (index + 1));

const namesInput = document.querySelector("#namesInput");
const fontSizeInput = document.querySelector("#fontSize");
const fontSizeValue = document.querySelector("#fontSizeValue");
const nameCount = document.querySelector("#nameCount");
const overflowNotice = document.querySelector("#overflowNotice");
const previewSummary = document.querySelector("#previewSummary");
const currentPageLabel = document.querySelector("#currentPage");
const pageTotalLabel = document.querySelector("#pageTotal");
const previousPageButton = document.querySelector("#previousPage");
const nextPageButton = document.querySelector("#nextPage");
const canvasMount = document.querySelector("#canvasMount");
const printPages = document.querySelector("#printPages");

const templateImage = new Image();
templateImage.src = "assets/wenshu-form.png";

let currentPageIndex = 0;
let allNames = [];
let renderFrame = null;

function isDeceasedEntry(name) {
  const normalizedName = name.toLowerCase();
  return DECEASED_KEYWORDS.some((keyword) =>
    normalizedName.includes(keyword),
  );
}

function parseNames(value) {
  return String(value)
    .replaceAll("\u00a0", " ")
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter((name) => !isDeceasedEntry(name))
    .map((name) => name.replace(/[0-9\uFF10-\uFF19]/g, "").trim())
    .map((name) => name.replace(/["“”＂]/g, "").trim())
    .filter(Boolean);
}

function isChineseName(name) {
  return /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/u.test(name);
}

function splitIntoPages(names) {
  if (!names.length) return [{ names: [], language: "" }];

  const pages = [];
  const languageGroups = [
    {
      language: "English",
      names: names.filter((name) => !isChineseName(name)),
    },
    {
      language: "Chinese",
      names: names.filter(isChineseName),
    },
  ];

  languageGroups.forEach(({ language, names: languageNames }) => {
    for (
      let index = 0;
      index < languageNames.length;
      index += NAMES_PER_PAGE
    ) {
      pages.push({
        names: languageNames.slice(index, index + NAMES_PER_PAGE),
        language,
      });
    }
  });

  return pages;
}

function drawFoldAlignedTemplate(context) {
  SOURCE_PANEL_RANGES.forEach(([sourceStart, sourceEnd], panelIndex) => {
    const destinationStart = PANEL_BOUNDARIES[panelIndex];
    const destinationEnd = PANEL_BOUNDARIES[panelIndex + 1];

    context.drawImage(
      templateImage,
      sourceStart,
      0,
      sourceEnd - sourceStart,
      FORM_HEIGHT,
      destinationStart,
      0,
      destinationEnd - destinationStart,
      FORM_HEIGHT,
    );
  });

  context.save();
  context.strokeStyle = "#171117";
  context.lineWidth = 2;

  PANEL_BOUNDARIES.slice(1, -1).forEach((boundary) => {
    context.beginPath();
    context.moveTo(boundary, 0);
    context.lineTo(boundary, 40);
    context.moveTo(boundary, FORM_HEIGHT - 41);
    context.lineTo(boundary, FORM_HEIGHT);
    context.stroke();
  });

  context.restore();
}

function createFormCanvas(names, pageNumber, language) {
  const canvas = document.createElement("canvas");
  canvas.className = "form-canvas";
  canvas.dataset.pageSide = "front";
  canvas.width = FORM_WIDTH;
  canvas.height = FORM_HEIGHT;
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    `WenShu ${language ? `${language} ` : ""}form page ${pageNumber} with ${names.length} names`,
  );

  const context = canvas.getContext("2d");
  drawFoldAlignedTemplate(context);
  context.fillStyle = "#171117";
  context.textAlign = "center";
  context.textBaseline = "middle";

  const chosenSize = Number(fontSizeInput.value);
  context.font = `600 ${chosenSize}px ${PRINT_FONT_FAMILY}`;

  names.forEach((name, index) => {
    const column =
      boxCenters.x.length - 1 - Math.floor(index / boxCenters.y.length);
    const row = index % boxCenters.y.length;
    context.fillText(
      name,
      boxCenters.x[column],
      boxCenters.y[row] + 1,
      NAME_MAX_WIDTH,
    );
  });

  return canvas;
}

function createBlankBackCanvas(pageNumber) {
  const canvas = document.createElement("canvas");
  canvas.className = "form-canvas blank-back-canvas";
  canvas.dataset.pageSide = "back";
  canvas.width = FORM_WIDTH;
  canvas.height = FORM_HEIGHT;
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    `Solid pink reverse page for WenShu form page ${pageNumber}`,
  );

  const context = canvas.getContext("2d");
  context.fillStyle = FORM_BACKGROUND_COLOR;
  context.fillRect(0, 0, FORM_WIDTH, FORM_HEIGHT);

  return canvas;
}

function updateStatus(pages) {
  const count = allNames.length;
  const pageCount = pages.length;
  const currentLanguage = pages[currentPageIndex]?.language;
  nameCount.textContent = `${count} ${count === 1 ? "name" : "names"}`;
  pageTotalLabel.textContent = String(pageCount);
  currentPageLabel.textContent = String(currentPageIndex + 1);
  previewSummary.textContent = count
    ? `${count} ${count === 1 ? "name" : "names"} across ${pageCount} ${pageCount === 1 ? "page" : "pages"}${currentLanguage ? ` • ${currentLanguage} page` : ""}`
    : "Ready for names";

  if (pageCount > 1) {
    const extra = pages
      .slice(1)
      .reduce((total, page) => total + page.names.length, 0);
    overflowNotice.hidden = false;
    overflowNotice.textContent = `${extra} additional ${extra === 1 ? "name continues" : "names continue"} on the next ${pageCount - 1 === 1 ? "page" : `${pageCount - 1} pages`}.`;
  } else {
    overflowNotice.hidden = true;
    overflowNotice.textContent = "";
  }

  previousPageButton.disabled = currentPageIndex === 0;
  nextPageButton.disabled = currentPageIndex >= pageCount - 1;
}

function render() {
  allNames = parseNames(namesInput.value);
  const pages = splitIntoPages(allNames);
  currentPageIndex = Math.min(currentPageIndex, pages.length - 1);

  canvasMount.replaceChildren(
    createFormCanvas(
      pages[currentPageIndex].names,
      currentPageIndex + 1,
      pages[currentPageIndex].language,
    ),
  );

  const printCanvases = pages.flatMap((page, index) => {
    const pageNumber = index + 1;
    return [
      createFormCanvas(page.names, pageNumber, page.language),
      createBlankBackCanvas(pageNumber),
    ];
  });
  printPages.replaceChildren(...printCanvases);

  updateStatus(pages);
}

function scheduleRender() {
  window.cancelAnimationFrame(renderFrame);
  renderFrame = window.requestAnimationFrame(render);
}

namesInput.addEventListener("input", () => {
  currentPageIndex = 0;
  scheduleRender();
});

fontSizeInput.addEventListener("input", () => {
  fontSizeValue.value = `${fontSizeInput.value}px`;
  scheduleRender();
});

document.querySelector("#sampleButton").addEventListener("click", () => {
  namesInput.value = sampleNames.join("\n");
  currentPageIndex = 0;
  render();
  namesInput.focus();
});

document.querySelector("#clearButton").addEventListener("click", () => {
  namesInput.value = "";
  currentPageIndex = 0;
  render();
  namesInput.focus();
});

previousPageButton.addEventListener("click", () => {
  if (currentPageIndex === 0) return;
  currentPageIndex -= 1;
  render();
});

nextPageButton.addEventListener("click", () => {
  const pages = splitIntoPages(allNames);
  if (currentPageIndex >= pages.length - 1) return;
  currentPageIndex += 1;
  render();
});

document.querySelector("#printButton").addEventListener("click", () => {
  render();
  window.requestAnimationFrame(() => window.print());
});

templateImage.addEventListener("load", render);
templateImage.addEventListener("error", () => {
  canvasMount.textContent = "The form image could not be loaded.";
});

;(() => {
  const input = document.getElementById('namesInput');
  const counter = document.createElement('output');
  counter.setAttribute('for', input.id);
  counter.style.display = 'block';
  input.after(counter);
  const update = () => {
    const rows = input.value.split(/\r?\n/).map(row => row.trim()).filter(Boolean);
    counter.textContent = rows.length + ' lines · ' + (rows.length - new Set(rows).size) + ' repeated lines';
  };
  input.addEventListener('input', update);
  document.addEventListener('click', () => setTimeout(update, 0));
  document.addEventListener('change', () => setTimeout(update, 150));
  update();
})();
