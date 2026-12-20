package dev.himanshul.toolforge.service;

import com.github.difflib.DiffUtils;
import com.github.difflib.patch.AbstractDelta;
import com.github.difflib.patch.Chunk;
import com.github.difflib.patch.DeltaType;
import com.github.difflib.patch.Patch;
import dev.himanshul.toolforge.dto.DiffChunkDto;
import dev.himanshul.toolforge.dto.DiffRowDto;
import dev.himanshul.toolforge.dto.DiffSummaryDto;
import dev.himanshul.toolforge.dto.JsonDiffChangeDto;
import dev.himanshul.toolforge.dto.JsonDiffResponse;
import dev.himanshul.toolforge.dto.JsonDiffSummaryDto;
import dev.himanshul.toolforge.dto.TextDiffResponse;
import dev.himanshul.toolforge.dto.UnifiedDiffLineDto;
import dev.himanshul.toolforge.exception.InvalidDiffJsonException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.core.util.DefaultIndenter;
import tools.jackson.core.util.DefaultPrettyPrinter;
import tools.jackson.core.util.Separators;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.ObjectWriter;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.node.ArrayNode;

@Service
public class DiffService {

  private static final Pattern SIMPLE_IDENTIFIER = Pattern.compile("^[a-zA-Z_][a-zA-Z0-9_]*$");

  private final ObjectMapper objectMapper;
  private final ObjectWriter sortedCanonicalWriter;
  private final ObjectWriter unsortedCanonicalWriter;

  public DiffService(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
    Separators separators =
        Separators.createDefaultInstance().withObjectEmptySeparator("").withArrayEmptySeparator("");
    DefaultPrettyPrinter printer = new DefaultPrettyPrinter(separators);
    DefaultIndenter indenter = new DefaultIndenter("  ", "\n");
    printer.indentObjectsWith(indenter);
    printer.indentArraysWith(indenter);
    this.sortedCanonicalWriter =
        objectMapper.writer().with(printer).with(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS);
    this.unsortedCanonicalWriter = objectMapper.writer().with(printer);
  }

  public TextDiffResponse diffText(
      String left, String right, boolean ignoreWhitespace, boolean ignoreCase, int contextLines) {

    List<String> leftLines = splitLines(left);
    List<String> rightLines = splitLines(right);

    Patch<String> patch =
        DiffUtils.diff(
            leftLines,
            rightLines,
            (a, b) ->
                normalizeLine(a, ignoreWhitespace, ignoreCase)
                    .equals(normalizeLine(b, ignoreWhitespace, ignoreCase)));

    List<AbstractDelta<String>> deltas = patch.getDeltas();
    List<DiffChunkDto> chunks = buildChunks(deltas);
    List<DiffRowDto> sideBySide = buildSideBySide(leftLines, rightLines, deltas);
    List<UnifiedDiffLineDto> unified = buildUnified(leftLines, rightLines, deltas, contextLines);

    int added = 0;
    int removed = 0;
    int unchanged = 0;
    for (DiffRowDto row : sideBySide) {
      switch (row.type()) {
        case "EQUAL" -> unchanged++;
        case "INSERT" -> added++;
        case "DELETE" -> removed++;
        case "CHANGE" -> {
          added++;
          removed++;
        }
        default -> {
          // No-op
        }
      }
    }

    boolean identical = deltas.isEmpty();
    DiffSummaryDto summary = new DiffSummaryDto(added, removed, unchanged, chunks.size());

    return new TextDiffResponse(identical, summary, chunks, sideBySide, unified);
  }

  public JsonDiffResponse diffJson(String leftRaw, String rightRaw) {
    return diffJson(leftRaw, rightRaw, true, true);
  }

  public JsonDiffResponse diffJson(
      String leftRaw, String rightRaw, boolean ignoreKeyOrder, boolean ignoreWhitespace) {
    JsonNode leftNode = parseJsonNode("left", leftRaw);
    JsonNode rightNode = parseJsonNode("right", rightRaw);

    List<JsonDiffChangeDto> changes = new ArrayList<>();
    diffJsonNodes("$", leftNode, rightNode, ignoreKeyOrder, changes);

    String normalizedLeft;
    String normalizedRight;
    if (ignoreWhitespace) {
      normalizedLeft = writeCanonicalJson(leftNode, ignoreKeyOrder);
      normalizedRight = writeCanonicalJson(rightNode, ignoreKeyOrder);
    } else {
      normalizedLeft = normalizeEol(leftRaw);
      normalizedRight = normalizeEol(rightRaw);
      boolean whitespaceDiffers =
          ignoreKeyOrder
              ? !extractWhitespaceSignature(normalizedLeft)
                  .equals(extractWhitespaceSignature(normalizedRight))
              : !normalizedLeft.equals(normalizedRight);
      if (changes.isEmpty() && whitespaceDiffers) {
        changes.add(
            new JsonDiffChangeDto(
                "$",
                "CHANGED",
                objectMapper.getNodeFactory().stringNode(normalizedLeft),
                objectMapper.getNodeFactory().stringNode(normalizedRight)));
      }
    }

    int added = 0;
    int removed = 0;
    int changed = 0;
    for (JsonDiffChangeDto change : changes) {
      switch (change.type()) {
        case "ADDED" -> added++;
        case "REMOVED" -> removed++;
        case "CHANGED" -> changed++;
        default -> {
          // No-op
        }
      }
    }

    boolean identical = changes.isEmpty();
    JsonDiffSummaryDto summary = new JsonDiffSummaryDto(added, removed, changed, changes.size());

    TextDiffResponse lineDiff =
        identical
            ? diffText(normalizedLeft, normalizedLeft, false, false, 3)
            : diffText(normalizedLeft, normalizedRight, false, false, 3);

    return new JsonDiffResponse(
        identical, summary, changes, normalizedLeft, normalizedRight, lineDiff);
  }

  private JsonNode parseJsonNode(String side, String rawJson) {
    if (rawJson == null || rawJson.isBlank()) {
      throw new InvalidDiffJsonException(
          side, String.format("Invalid JSON in %s input: JSON input cannot be empty.", side), 1, 1);
    }
    try {
      JsonNode node = objectMapper.readTree(rawJson);
      if (node == null || node.isMissingNode()) {
        throw new InvalidDiffJsonException(
            side,
            String.format("Invalid JSON in %s input: JSON input cannot be empty.", side),
            1,
            1);
      }
      return node;
    } catch (JacksonException e) {
      Integer line = e.getLocation() != null ? (int) e.getLocation().getLineNr() : null;
      Integer column = e.getLocation() != null ? (int) e.getLocation().getColumnNr() : null;
      String cleanMessage =
          e.getOriginalMessage() != null && !e.getOriginalMessage().isBlank()
              ? e.getOriginalMessage()
              : "Invalid JSON syntax";
      throw new InvalidDiffJsonException(
          side, String.format("Invalid JSON in %s input: %s", side, cleanMessage), line, column);
    }
  }

  private String writeCanonicalJson(JsonNode node, boolean sortKeys) {
    Object rawObject = objectMapper.treeToValue(node, Object.class);
    return (sortKeys ? sortedCanonicalWriter : unsortedCanonicalWriter)
        .writeValueAsString(rawObject);
  }

  private String normalizeEol(String text) {
    return text.replace("\r\n", "\n").replace("\r", "\n");
  }

  private ArrayNode toStringArrayNode(List<String> values) {
    ArrayNode array = objectMapper.getNodeFactory().arrayNode();
    for (String value : values) {
      array.add(value);
    }
    return array;
  }

  private List<String> extractWhitespaceSignature(String raw) {
    List<String> gaps = new ArrayList<>();
    int len = raw.length();
    int i = 0;
    String prevKind = "START";
    while (i < len) {
      int wsStart = i;
      while (i < len && Character.isWhitespace(raw.charAt(i))) {
        i++;
      }
      String ws = raw.substring(wsStart, i);
      if (i >= len) {
        gaps.add(prevKind + "->END:" + ws);
        return sortAndReturn(gaps);
      }
      char ch = raw.charAt(i);
      String nextKind = tokenKind(ch);
      gaps.add(prevKind + "->" + nextKind + ":" + ws);
      if (ch == '"') {
        i = skipJsonString(raw, i);
      } else if ("VAL".equals(nextKind)) {
        while (i < len && isValueChar(raw.charAt(i))) {
          i++;
        }
      } else {
        i++;
      }
      prevKind = nextKind;
    }
    gaps.add(prevKind + "->END:");
    return sortAndReturn(gaps);
  }

  private List<String> sortAndReturn(List<String> gaps) {
    Collections.sort(gaps);
    return gaps;
  }

  private String tokenKind(char ch) {
    return switch (ch) {
      case '{', '}', '[', ']', ':', ',' -> String.valueOf(ch);
      default -> "VAL";
    };
  }

  private int skipJsonString(String raw, int start) {
    int i = start + 1;
    int len = raw.length();
    while (i < len) {
      char ch = raw.charAt(i);
      if (ch == '\\') {
        i += 2;
      } else if (ch == '"') {
        return i + 1;
      } else {
        i++;
      }
    }
    return len;
  }

  private boolean isValueChar(char ch) {
    return !Character.isWhitespace(ch)
        && ch != '{'
        && ch != '}'
        && ch != '['
        && ch != ']'
        && ch != ':'
        && ch != ','
        && ch != '"';
  }

  private void diffJsonNodes(
      String path,
      JsonNode left,
      JsonNode right,
      boolean ignoreKeyOrder,
      List<JsonDiffChangeDto> changes) {

    if (left.isObject() && right.isObject()) {
      if (!ignoreKeyOrder) {
        List<String> leftSharedKeys = left.propertyNames().stream().filter(right::has).toList();
        List<String> rightSharedKeys = right.propertyNames().stream().filter(left::has).toList();
        if (!leftSharedKeys.equals(rightSharedKeys)) {
          changes.add(
              new JsonDiffChangeDto(
                  path,
                  "CHANGED",
                  toStringArrayNode(leftSharedKeys),
                  toStringArrayNode(rightSharedKeys)));
        }
      }

      Set<String> allKeys = new LinkedHashSet<>(left.propertyNames());
      allKeys.addAll(right.propertyNames());

      for (String key : allKeys) {
        String childPath = formatPropertyPath(path, key);
        boolean inLeft = left.has(key);
        boolean inRight = right.has(key);

        if (!inLeft) {
          changes.add(new JsonDiffChangeDto(childPath, "ADDED", null, right.get(key)));
        } else if (!inRight) {
          changes.add(new JsonDiffChangeDto(childPath, "REMOVED", left.get(key), null));
        } else {
          diffJsonNodes(childPath, left.get(key), right.get(key), ignoreKeyOrder, changes);
        }
      }
      return;
    }

    if (left.isArray() && right.isArray()) {
      int maxLen = Math.max(left.size(), right.size());
      for (int i = 0; i < maxLen; i++) {
        String childPath = path + "[" + i + "]";
        if (i >= left.size()) {
          changes.add(new JsonDiffChangeDto(childPath, "ADDED", null, right.get(i)));
        } else if (i >= right.size()) {
          changes.add(new JsonDiffChangeDto(childPath, "REMOVED", left.get(i), null));
        } else {
          diffJsonNodes(childPath, left.get(i), right.get(i), ignoreKeyOrder, changes);
        }
      }
      return;
    }

    if (!areJsonValuesEqual(left, right)) {
      changes.add(new JsonDiffChangeDto(path, "CHANGED", left, right));
    }
  }

  private boolean areJsonValuesEqual(JsonNode left, JsonNode right) {
    if (left.isNumber() && right.isNumber()) {
      return left.decimalValue().compareTo(right.decimalValue()) == 0;
    }
    return left.equals(right);
  }

  private String formatPropertyPath(String parentPath, String key) {
    if (SIMPLE_IDENTIFIER.matcher(key).matches()) {
      return parentPath + "." + key;
    }
    String escapedKey = key.replace("\\", "\\\\").replace("\"", "\\\"");
    return parentPath + "[\"" + escapedKey + "\"]";
  }

  private List<String> splitLines(String text) {
    if (text == null || text.isEmpty()) {
      return List.of();
    }
    String normalized = text.replace("\r\n", "\n").replace("\r", "\n");
    return Arrays.asList(normalized.split("\n", -1));
  }

  private String normalizeLine(String line, boolean ignoreWhitespace, boolean ignoreCase) {
    String result = line;
    if (ignoreWhitespace) {
      result = result.trim().replaceAll("\\s+", " ");
    }
    if (ignoreCase) {
      result = result.toLowerCase(Locale.ROOT);
    }
    return result;
  }

  private List<DiffChunkDto> buildChunks(List<AbstractDelta<String>> deltas) {
    List<DiffChunkDto> chunks = new ArrayList<>();
    for (AbstractDelta<String> delta : deltas) {
      Chunk<String> source = delta.getSource();
      Chunk<String> target = delta.getTarget();
      chunks.add(
          new DiffChunkDto(
              delta.getType().name(),
              source.getPosition() + 1,
              source.size(),
              target.getPosition() + 1,
              target.size(),
              new ArrayList<>(source.getLines()),
              new ArrayList<>(target.getLines())));
    }
    return chunks;
  }

  private List<DiffRowDto> buildSideBySide(
      List<String> leftLines, List<String> rightLines, List<AbstractDelta<String>> deltas) {

    List<DiffRowDto> rows = new ArrayList<>();
    int leftIdx = 0;
    int rightIdx = 0;

    for (AbstractDelta<String> delta : deltas) {
      Chunk<String> source = delta.getSource();
      Chunk<String> target = delta.getTarget();

      while (leftIdx < source.getPosition()) {
        rows.add(
            new DiffRowDto(
                "EQUAL",
                leftIdx + 1,
                rightIdx + 1,
                leftLines.get(leftIdx),
                rightLines.get(rightIdx)));
        leftIdx++;
        rightIdx++;
      }

      List<String> srcLines = source.getLines();
      List<String> tgtLines = target.getLines();
      DeltaType type = delta.getType();

      if (type == DeltaType.INSERT) {
        for (String line : tgtLines) {
          rows.add(new DiffRowDto("INSERT", null, rightIdx + 1, null, line));
          rightIdx++;
        }
      } else if (type == DeltaType.DELETE) {
        for (String line : srcLines) {
          rows.add(new DiffRowDto("DELETE", leftIdx + 1, null, line, null));
          leftIdx++;
        }
      } else {
        int max = Math.max(srcLines.size(), tgtLines.size());
        for (int i = 0; i < max; i++) {
          if (i < srcLines.size() && i < tgtLines.size()) {
            rows.add(
                new DiffRowDto(
                    "CHANGE", leftIdx + 1, rightIdx + 1, srcLines.get(i), tgtLines.get(i)));
            leftIdx++;
            rightIdx++;
          } else if (i < srcLines.size()) {
            rows.add(new DiffRowDto("DELETE", leftIdx + 1, null, srcLines.get(i), null));
            leftIdx++;
          } else {
            rows.add(new DiffRowDto("INSERT", null, rightIdx + 1, null, tgtLines.get(i)));
            rightIdx++;
          }
        }
      }
    }

    while (leftIdx < leftLines.size() && rightIdx < rightLines.size()) {
      rows.add(
          new DiffRowDto(
              "EQUAL",
              leftIdx + 1,
              rightIdx + 1,
              leftLines.get(leftIdx),
              rightLines.get(rightIdx)));
      leftIdx++;
      rightIdx++;
    }

    return rows;
  }

  private List<UnifiedDiffLineDto> buildUnified(
      List<String> leftLines,
      List<String> rightLines,
      List<AbstractDelta<String>> deltas,
      int contextLines) {

    if (deltas.isEmpty()) {
      return List.of();
    }

    List<UnifiedDiffLineDto> result = new ArrayList<>();
    int i = 0;

    while (i < deltas.size()) {
      int groupEnd = i;
      while (groupEnd + 1 < deltas.size()) {
        AbstractDelta<String> current = deltas.get(groupEnd);
        AbstractDelta<String> next = deltas.get(groupEnd + 1);
        int currentEnd = current.getSource().getPosition() + current.getSource().size();
        if (next.getSource().getPosition() - currentEnd <= 2 * contextLines) {
          groupEnd++;
        } else {
          break;
        }
      }

      AbstractDelta<String> first = deltas.get(i);
      AbstractDelta<String> last = deltas.get(groupEnd);

      int ctxStartLeft = Math.max(0, first.getSource().getPosition() - contextLines);
      int leadingContext = first.getSource().getPosition() - ctxStartLeft;
      int ctxStartRight = Math.max(0, first.getTarget().getPosition() - leadingContext);

      int lastEndLeft = last.getSource().getPosition() + last.getSource().size();
      int ctxEndLeft = Math.min(leftLines.size(), lastEndLeft + contextLines);

      List<UnifiedDiffLineDto> hunkBody = new ArrayList<>();
      int leftCursor = ctxStartLeft;
      int rightCursor = ctxStartRight;

      for (int d = i; d <= groupEnd; d++) {
        AbstractDelta<String> delta = deltas.get(d);
        while (leftCursor < delta.getSource().getPosition()) {
          hunkBody.add(
              new UnifiedDiffLineDto(
                  "CONTEXT", leftCursor + 1, rightCursor + 1, leftLines.get(leftCursor)));
          leftCursor++;
          rightCursor++;
        }

        for (String line : delta.getSource().getLines()) {
          hunkBody.add(new UnifiedDiffLineDto("DELETE", leftCursor + 1, null, line));
          leftCursor++;
        }

        for (String line : delta.getTarget().getLines()) {
          hunkBody.add(new UnifiedDiffLineDto("INSERT", null, rightCursor + 1, line));
          rightCursor++;
        }
      }

      while (leftCursor < ctxEndLeft && rightCursor < rightLines.size()) {
        hunkBody.add(
            new UnifiedDiffLineDto(
                "CONTEXT", leftCursor + 1, rightCursor + 1, leftLines.get(leftCursor)));
        leftCursor++;
        rightCursor++;
      }

      int origCount = leftCursor - ctxStartLeft;
      int revCount = rightCursor - ctxStartRight;
      int origHeaderStart = origCount == 0 ? ctxStartLeft : ctxStartLeft + 1;
      int revHeaderStart = revCount == 0 ? ctxStartRight : ctxStartRight + 1;

      result.add(
          new UnifiedDiffLineDto(
              "HUNK",
              null,
              null,
              String.format(
                  "@@ -%d,%d +%d,%d @@", origHeaderStart, origCount, revHeaderStart, revCount)));
      result.addAll(hunkBody);

      i = groupEnd + 1;
    }

    return result;
  }
}
