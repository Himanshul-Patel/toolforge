package dev.himanshul.toolforge.service;

import dev.himanshul.toolforge.dto.JsonValidateResponse;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.core.util.DefaultIndenter;
import tools.jackson.core.util.DefaultPrettyPrinter;
import tools.jackson.core.util.Separators;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.ObjectWriter;
import tools.jackson.databind.SerializationFeature;

@Service
public class JsonService {

  private final ObjectMapper objectMapper;

  public JsonService(ObjectMapper objectMapper) {
    this.objectMapper = objectMapper;
  }

  public String format(String rawJson, String indent, boolean sortKeys) throws JacksonException {
    // 1. Parse raw input into Map/List structure
    Object jsonObject = objectMapper.readValue(rawJson, Object.class);

    // 2. Configure indenter (2 spaces, 4 spaces, or tab) and compact empty containers
    String indentString = resolveIndent(indent);
    Separators separators =
        Separators.createDefaultInstance().withObjectEmptySeparator("").withArrayEmptySeparator("");
    DefaultPrettyPrinter printer = new DefaultPrettyPrinter(separators);
    DefaultIndenter indenter = new DefaultIndenter(indentString, "\n");
    printer.indentObjectsWith(indenter);
    printer.indentArraysWith(indenter);

    // 3. Build writer with pretty printer and optional key sorting
    ObjectWriter writer = objectMapper.writer().with(printer);
    if (sortKeys) {
      writer = writer.with(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS);
    }

    // 4. Serialize back to formatted string
    return writer.writeValueAsString(jsonObject);
  }

  public String minify(String rawJson) throws JacksonException {
    // 1. Parse and validate syntax
    Object jsonObject = objectMapper.readValue(rawJson, Object.class);

    // 2. Default serializer writes compact JSON without pretty printer
    return objectMapper.writeValueAsString(jsonObject);
  }

  public JsonValidateResponse validate(String rawJson) {
    if (rawJson == null || rawJson.isBlank()) {
      return new JsonValidateResponse(false, 1, 1, "JSON input cannot be empty");
    }
    try {
      JsonNode node = objectMapper.readTree(rawJson);
      if (node == null || node.isMissingNode()) {
        return new JsonValidateResponse(false, 1, 1, "JSON input cannot be empty");
      }
      return new JsonValidateResponse(true, null, null, "Valid JSON");
    } catch (JacksonException e) {
      Integer line = e.getLocation() != null ? (int) e.getLocation().getLineNr() : null;
      Integer column = e.getLocation() != null ? (int) e.getLocation().getColumnNr() : null;
      String cleanMessage = extractCleanMessage(e);
      return new JsonValidateResponse(false, line, column, cleanMessage);
    }
  }

  private String extractCleanMessage(JacksonException e) {
    String message = e.getOriginalMessage();
    if (message == null || message.isBlank()) {
      return "Invalid JSON syntax";
    }
    return message;
  }

  private String resolveIndent(String indent) {
    if ("4".equals(indent)) {
      return "    ";
    }
    if ("tab".equalsIgnoreCase(indent)) {
      return "\t";
    }
    return "  "; // default 2 spaces
  }
}
