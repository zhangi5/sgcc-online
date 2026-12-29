(function (global) {
  "use strict";

  var SGCC = global.SGCC = global.SGCC || {};
  var Utils = SGCC.Utils;

  var Bank = {
    papers: [],
    errors: [],
    init: function (raw) {
      this.papers = [];
      this.errors = [];

      if (!raw || !Array.isArray(raw.papers) || raw.papers.length === 0) {
        this.errors.push("题库为空：data/papers.js 中没有找到可用的试卷。");
        return this;
      }

      var paperIds = {};
      raw.papers.forEach(function (rawPaper, index) {
        var paperErrors = [];
        validatePaper(rawPaper, "试卷 " + (index + 1), paperErrors);

        if (rawPaper && rawPaper.id) {
          if (paperIds[rawPaper.id]) {
            paperErrors.push("试卷 id 重复：" + rawPaper.id);
          } else {
            paperIds[rawPaper.id] = true;
          }
        }

        if (paperErrors.length) {
          paperErrors.forEach(function (message) {
            Bank.errors.push(message);
          });
          return;
        }

        preparePaper(rawPaper);
        Bank.papers.push(rawPaper);
      });

      if (this.papers.length === 0 && this.errors.length === 0) {
        this.errors.push("没有通过校验的试卷。");
      }

      return this;
    },

    getPaper: function (paperId) {
      return this.papers.find(function (paper) {
        return paper.id === paperId;
      }) || null;
    },

    getErrorsText: function () {
      return this.errors.join("\n");
    }
  };

  function validatePaper(paper, path, errors) {
    if (!paper || typeof paper !== "object") {
      errors.push(path + "：不是对象。");
      return;
    }
    if (!paper.id) errors.push(path + "：缺少 id。");
    if (!paper.title) errors.push(path + "：缺少 title。");
    if (!(Number(paper.durationMinutes) > 0)) {
      errors.push(path + "：durationMinutes 必须是正数。");
    }
    if (!(Number(paper.fullScore) > 0)) {
      errors.push(path + "：fullScore 必须是正数。");
    }
    if (!Array.isArray(paper.sections) || paper.sections.length === 0) {
      errors.push(path + "：sections 必须是非空数组。");
      return;
    }

    var seenQuestionIds = {};
    var seenMaterialIds = {};
    var totalScore = 0;
    var totalQuestions = 0;

    paper.sections.forEach(function (section, sectionIndex) {
      var sectionPath = path + " / 板块 " + (sectionIndex + 1);
      if (!section || typeof section !== "object") {
        errors.push(sectionPath + "：不是对象。");
        return;
      }
      if (!section.id) errors.push(sectionPath + "：缺少 id。");
      if (!section.title) errors.push(sectionPath + "：缺少 title。");

      if (section.type === "material") {
        if (!Array.isArray(section.materials) || section.materials.length === 0) {
          errors.push(sectionPath + "：材料板块必须包含 materials。");
          return;
        }

        section.materials.forEach(function (material, materialIndex) {
          var materialPath = sectionPath + " / 材料 " + (materialIndex + 1);
          if (!material || typeof material !== "object") {
            errors.push(materialPath + "：不是对象。");
            return;
          }
          if (!material.id) errors.push(materialPath + "：缺少 id。");
          if (!material.title) errors.push(materialPath + "：缺少 title。");
          if (material.id) {
            if (seenMaterialIds[material.id]) {
              errors.push(materialPath + "：材料 id 重复：" + material.id);
            } else {
              seenMaterialIds[material.id] = true;
            }
          }
          if (!Array.isArray(material.content) || material.content.length === 0) {
            errors.push(materialPath + "：共用材料 content 必须是非空内容块数组。");
          } else {
            validateBlocks(material.content, materialPath + " / content", errors);
          }
          if (!Array.isArray(material.questions) || material.questions.length === 0) {
            errors.push(materialPath + "：至少需要一道小题。");
            return;
          }

          material.questions.forEach(function (question, questionIndex) {
            var questionPath = materialPath + " / 小题 " + (questionIndex + 1);
            validateQuestion(question, questionPath, true, seenQuestionIds, errors);
            if (question) {
              totalScore += Number(question.score) || 0;
              totalQuestions += 1;
            }
          });
        });
        return;
      }

      if (["single", "multiple", "judgment"].indexOf(section.type) === -1) {
        errors.push(sectionPath + "：未知板块类型 " + section.type + "。");
        return;
      }
      if (!Array.isArray(section.questions) || section.questions.length === 0) {
        errors.push(sectionPath + "：至少需要一道题。");
        return;
      }

      section.questions.forEach(function (question, questionIndex) {
        var questionPath = sectionPath + " / 题目 " + (questionIndex + 1);
        validateQuestion(question, questionPath, false, seenQuestionIds, errors);
        if (question) {
          totalScore += Number(question.score) || 0;
          totalQuestions += 1;
        }
        if (question && question.type !== section.type) {
          errors.push(questionPath + "：题型 " + question.type + " 与板块类型 " + section.type + " 不一致。");
        }
      });
    });

    if (totalQuestions === 0) {
      errors.push(path + "：没有题目。");
    }
    if (Math.abs(totalScore - Number(paper.fullScore)) > 0.0001) {
      errors.push(
        path + "：题目分值合计为 " + totalScore + "，与 fullScore " + paper.fullScore + " 不一致。"
      );
    }
  }

  function validateQuestion(question, path, inMaterial, seenQuestionIds, errors) {
    if (!question || typeof question !== "object") {
      errors.push(path + "：不是对象。");
      return;
    }
    if (!question.id) {
      errors.push(path + "：缺少 id。");
    } else {
      if (seenQuestionIds[question.id]) {
        errors.push(path + "：题目 id 重复：" + question.id);
      } else {
        seenQuestionIds[question.id] = true;
      }
    }

    if (question.type === "material") {
      if (question.answerMode !== "single" && question.answerMode !== "multiple") {
        errors.push(path + "：材料题小题的 answerMode 必须是 single 或 multiple。");
      }
      if (!inMaterial) {
        errors.push(path + "：材料题小题必须放在 material 板块的材料组中。");
      }
    } else if (["single", "multiple", "judgment"].indexOf(question.type) === -1) {
      errors.push(path + "：未知题型 " + question.type + "。");
    } else if (inMaterial) {
      errors.push(path + "：材料组内小题的 type 必须是 material。");
    }

    if (!(Number(question.score) > 0)) {
      errors.push(path + "：score 必须是正数。");
    }

    if (!Array.isArray(question.stem) || question.stem.length === 0) {
      errors.push(path + "：stem 必须是非空内容块数组。");
    } else {
      validateBlocks(question.stem, path + " / stem", errors);
    }

    if (question.analysis !== undefined) {
      validateBlocks(question.analysis, path + " / analysis", errors);
    }

    var needsOptions = question.type === "single" ||
      question.type === "multiple" ||
      question.type === "material";
    var optionKeys = [];

    if (needsOptions) {
      if (!Array.isArray(question.options) || question.options.length < 2) {
        errors.push(path + "：至少需要两个选项。");
      } else {
        var optionKeySet = {};
        question.options.forEach(function (option, optionIndex) {
          var optionPath = path + " / 选项 " + (optionIndex + 1);
          if (!option || typeof option !== "object") {
            errors.push(optionPath + "：不是对象。");
            return;
          }
          if (!option.key) {
            errors.push(optionPath + "：缺少 key。");
          } else {
            if (optionKeySet[option.key]) {
              errors.push(optionPath + "：选项 key 重复：" + option.key);
            }
            optionKeySet[option.key] = true;
            optionKeys.push(option.key);
          }
          if (!Array.isArray(option.content)) {
            errors.push(optionPath + "：content 必须是内容块数组。");
          } else {
            validateBlocks(option.content, optionPath + " / content", errors);
          }
        });
      }
    }

    var answerTypeIsArray = question.type === "multiple" ||
      (question.type === "material" && question.answerMode === "multiple");

    if (answerTypeIsArray) {
      if (!Array.isArray(question.answer) || question.answer.length === 0) {
        errors.push(path + "：多选题答案必须是非空数组。");
      } else {
        var seenAnswer = {};
        question.answer.forEach(function (key) {
          if (typeof key !== "string") {
            errors.push(path + "：多选题答案必须全部是字符串。");
            return;
          }
          if (seenAnswer[key]) {
            errors.push(path + "：多选题答案有重复项：" + key);
          }
          seenAnswer[key] = true;
          if (optionKeys.length && optionKeys.indexOf(key) === -1) {
            errors.push(path + "：答案 " + key + " 不在选项中。");
          }
        });
      }
    } else {
      if (typeof question.answer !== "string") {
        errors.push(path + "：单选题、判断题、材料单选的答案必须是字符串。");
      } else if (question.type === "judgment") {
        if (question.answer !== "A" && question.answer !== "B") {
          errors.push(path + "：判断题答案只能是 A 或 B。");
        }
      } else if (optionKeys.length && optionKeys.indexOf(question.answer) === -1) {
        errors.push(path + "：答案 " + question.answer + " 不在选项中。");
      }
    }

    if (question.type === "judgment" && question.options) {
      errors.push(path + "：判断题不保存 options，页面会固定显示 A 正确、B 错误。");
    }
  }

  function validateBlocks(blocks, path, errors) {
    if (!Array.isArray(blocks)) {
      errors.push(path + "：必须是内容块数组。");
      return;
    }

    blocks.forEach(function (block, index) {
      var blockPath = path + " / 块 " + (index + 1);
      if (!block || typeof block !== "object") {
        errors.push(blockPath + "：不是对象。");
        return;
      }

      switch (block.type) {
        case "text":
          if (typeof block.html !== "string") {
            errors.push(blockPath + "：text.html 必须是字符串。");
          }
          break;
        case "image":
          if (typeof block.src !== "string" || !block.src) {
            errors.push(blockPath + "：image.src 不能为空。");
          } else if (!block.src.startsWith("images/")) {
            errors.push(blockPath + "：图片路径必须使用 images/ 开头的相对路径。");
          }
          break;
        case "table":
          if (typeof block.html !== "string" || block.html.indexOf("<table") === -1) {
            errors.push(blockPath + "：table.html 必须包含 table 标签。");
          }
          break;
        case "formula":
          if (typeof block.tex !== "string" || !block.tex) {
            errors.push(blockPath + "：formula.tex 不能为空。");
          }
          break;
        default:
          errors.push(blockPath + "：未知内容块类型 " + block.type + "。");
      }
    });
  }

  function preparePaper(paper) {
    var displayNo = 0;
    var counts = {
      single: 0,
      multiple: 0,
      judgment: 0,
      material: 0
    };

    paper.allQuestions = [];
    paper.typeCounts = counts;

    paper.sections.forEach(function (section) {
      if (section.type === "material") {
        section.materials.forEach(function (material) {
          material.sectionId = section.id;
          material.sectionTitle = section.title;
          material.questions.forEach(function (question) {
            displayNo += 1;
            question.displayNo = displayNo;
            question.sectionId = section.id;
            question.sectionTitle = section.title;
            question.materialId = material.id;
            question.materialTitle = material.title;
            normalizeRuntimeQuestion(question);
            paper.allQuestions.push(question);
            counts.material += 1;
          });
        });
        return;
      }

      section.questions.forEach(function (question) {
        displayNo += 1;
        question.displayNo = displayNo;
        question.sectionId = section.id;
        question.sectionTitle = section.title;
        question.materialId = null;
        question.materialTitle = null;
        normalizeRuntimeQuestion(question);
        paper.allQuestions.push(question);
        counts[section.type] += 1;
      });
    });

    paper.totalQuestions = paper.allQuestions.length;
    paper.scoreTotal = Utils.sumScores(paper.allQuestions);
    paper.validated = true;
  }

  function normalizeRuntimeQuestion(question) {
    if (!Array.isArray(question.analysis)) {
      question.analysis = [];
    }
    question.answer = Utils.normalizeAnswer(question, question.answer);
  }

  SGCC.Bank = Bank;
})(window);
