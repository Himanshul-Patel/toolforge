package dev.himanshul.toolforge.service;

import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.core.util.DefaultIndenter;
import tools.jackson.core.util.DefaultPrettyPrinter;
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

    // 2. Configure indenter (2 spaces, 4 spaces, or tab)
    String indentString = resolveIndent(indent);
    DefaultPrettyPrinter printer = new DefaultPrettyPrinter();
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
