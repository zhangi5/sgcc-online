(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};
  var Content = {};

  function render(blocks, options) {
    var settings = options || {};
    var root = document.createElement("div");
    root.className = "content";
    if (settings.className) {
      root.classList.add(settings.className);
    }

    var safeBlocks = Array.isArray(blocks) ? blocks : [];
    safeBlocks.forEach(function (block) {
      var element = renderBlock(block);
      if (element) {
        root.appendChild(element);
      }
    });

    applyMath(root);
    return root;
  }

  function renderBlock(block) {
    if (!block || typeof block !== "object") {
      return null;
    }

    switch (block.type) {
      case "text":
        return renderText(block);
      case "image":
        return renderImage(block);
      case "table":
        return renderTable(block);
      case "formula":
        return renderFormula(block);
      default:
        return null;
    }
  }

  function renderText(block) {
    var element = document.createElement("div");
    element.className = "content-text";
    element.innerHTML = block.html || "";
    return element;
  }

  function renderImage(block) {
    var figure = document.createElement("figure");
    figure.className = "content-figure";
    if (block.kind === "chart") {
      figure.classList.add("is-chart");
    }

    var image = document.createElement("img");
    image.src = block.src || "";
    image.alt = block.alt || "";
    image.decoding = "async";
    image.addEventListener("error", function () {
      var fallback = document.createElement("div");
      fallback.className = "image-error";
      fallback.textContent = "图片加载失败：" + (block.src || "未知路径");
      if (image.parentNode) {
        image.parentNode.replaceChild(fallback, image);
      }
    });
    figure.appendChild(image);

    if (block.caption) {
      var caption = document.createElement("figcaption");
      caption.textContent = block.caption;
      figure.appendChild(caption);
    }

    return figure;
  }

  function renderTable(block) {
    var wrap = document.createElement("div");
    wrap.className = "content-table-wrap";

    if (block.caption) {
      var caption = document.createElement("div");
      caption.className = "content-table-caption";
      caption.textContent = block.caption;
      wrap.appendChild(caption);
    }

    var surface = document.createElement("div");
    surface.className = "content-table-surface";
    surface.innerHTML = block.html || "";
    wrap.appendChild(surface);
    return wrap;
  }

  function renderFormula(block) {
    var display = block.display !== false;
    var wrap = document.createElement(display ? "div" : "span");
    wrap.className = "content-formula" + (display ? "" : " is-inline");

    if (global.katex && typeof global.katex.render === "function") {
      try {
        global.katex.render(block.tex || "", wrap, {
          displayMode: display,
          throwOnError: false,
          strict: "ignore"
        });
      } catch (error) {
        wrap.textContent = block.tex || "";
      }
    } else {
      wrap.textContent = block.tex || "";
    }

    return wrap;
  }

  function applyMath(root) {
    if (typeof global.renderMathInElement !== "function") {
      return;
    }
    try {
      global.renderMathInElement(root, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false }
        ],
        throwOnError: false,
        strict: "ignore"
      });
    } catch (error) {
      // 公式渲染失败时保留原文，不影响整道题和整份试卷。
    }
  }

  Content.render = render;

  SGCC.Content = Content;
})(window);
