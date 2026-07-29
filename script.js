const FORM_WIDTH = 1491;
const FORM_HEIGHT = 1055;
const NAMES_PER_PAGE = 48;

const boxCenters = {
  x: [156, 441, 733, 1025],
  y: [73, 155, 238, 319, 402, 484, 566, 647, 729, 812, 894, 976],
};

const sampleNames = [
  "张伟",
  "李娜",
  "王强",
  "陈静",
  "刘洋",
  "赵敏",
  "黄磊",
  "周慧",
  "吴迪",
  "徐峰",
  "孙丽",
  "马超",
  "林芳",
  "何平",
  "郭勇",
  "郑洁",
  "冯军",
  "罗敏",
  "高翔",
  "朱琳",
  "韩梅",
  "杨帆",
  "许亮",
  "谢雨",
];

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

function parseNames(value) {
  return String(value)
    .replaceAll("\u00a0", " ")
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean);
}

function splitIntoPages(names) {
  if (!names.length) return [[]];

  const pages = [];
  for (let index = 0; index < names.length; index += NAMES_PER_PAGE) {
    pages.push(names.slice(index, index + NAMES_PER_PAGE));
  }
  return pages;
}

function getTextSize(context, name, chosenSize) {
  const maximumWidth = 205;
  let size = chosenSize;

  while (size > 16) {
    context.font = `600 ${size}px "Noto Serif CJK SC", "Songti SC", "STSong", "SimSun", serif`;
    if (context.measureText(name).width <= maximumWidth) break;
    size -= 1;
  }

  return size;
}

function createFormCanvas(names, pageNumber) {
  const canvas = document.createElement("canvas");
  canvas.className = "form-canvas";
  canvas.width = FORM_WIDTH;
  canvas.height = FORM_HEIGHT;
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    `WenShu form page ${pageNumber} with ${names.length} names`,
  );

  const context = canvas.getContext("2d");
  context.drawImage(templateImage, 0, 0, FORM_WIDTH, FORM_HEIGHT);
  context.fillStyle = "#171117";
  context.textAlign = "center";
  context.textBaseline = "middle";

  const chosenSize = Number(fontSizeInput.value);

  names.forEach((name, index) => {
    const column = Math.floor(index / boxCenters.y.length);
    const row = index % boxCenters.y.length;
    const size = getTextSize(context, name, chosenSize);
    context.font = `600 ${size}px "Noto Serif CJK SC", "Songti SC", "STSong", "SimSun", serif`;
    context.fillText(name, boxCenters.x[column], boxCenters.y[row] + 1);
  });

  return canvas;
}

function updateStatus(pages) {
  const count = allNames.length;
  const pageCount = pages.length;
  nameCount.textContent = `${count} ${count === 1 ? "name" : "names"}`;
  pageTotalLabel.textContent = String(pageCount);
  currentPageLabel.textContent = String(currentPageIndex + 1);
  previewSummary.textContent = count
    ? `${count} ${count === 1 ? "name" : "names"} across ${pageCount} ${pageCount === 1 ? "page" : "pages"}`
    : "Ready for names";

  if (count > NAMES_PER_PAGE) {
    const extra = count - NAMES_PER_PAGE;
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
    createFormCanvas(pages[currentPageIndex], currentPageIndex + 1),
  );

  const printCanvases = pages.map((page, index) =>
    createFormCanvas(page, index + 1),
  );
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
