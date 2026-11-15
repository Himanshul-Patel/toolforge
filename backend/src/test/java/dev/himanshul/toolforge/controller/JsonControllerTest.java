package dev.himanshul.toolforge.controller;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.himanshul.toolforge.exception.GlobalExceptionHandler;
import dev.himanshul.toolforge.filter.RequestSizeLimitFilter;
import dev.himanshul.toolforge.service.JsonService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(JsonController.class)
@Import({JsonService.class, GlobalExceptionHandler.class, RequestSizeLimitFilter.class})
class JsonControllerTest {

  @Autowired private MockMvc mockMvc;

  @Test
  void shouldReturnFormattedJsonWithDefaultsWhenOptionalFieldsOmitted() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\"hello\\":\\"world\\"}"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").value("{\n  \"hello\" : \"world\"\n}"));
  }

  @Test
  void shouldReturnFormattedJsonWithFourSpaces() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\"hello\\":\\"world\\"}",
          "indent": "4"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").value("{\n    \"hello\" : \"world\"\n}"));
  }

  @Test
  void shouldReturnFormattedJsonWithTabs() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\"hello\\":\\"world\\"}",
          "indent": "tab"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").value("{\n\t\"hello\" : \"world\"\n}"));
  }

  @Test
  void shouldSortKeysWhenRequested() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\"z\\":1,\\"a\\":2}",
          "sortKeys": true
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").value(containsString("\"a\" : 2,\n  \"z\" : 1")));
  }

  @Test
  void shouldReturnBadRequestWhenFormatInputIsBlank() throws Exception {
    String requestBody =
        """
        {
          "input": "   ",
          "indent": "2"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.error").value("Bad Request"))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.path").value("/api/v1/json/format"))
        .andExpect(jsonPath("$.details[0].field").value("input"));
  }

  @Test
  void shouldReturnBadRequestWhenFormatInputIsNull() throws Exception {
    String requestBody =
        """
        {
          "indent": "2"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void shouldReturnBadRequestInStandardErrorShapeWhenFormatHasSyntaxError() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\"broken\\": }"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.error").value("Bad Request"))
        .andExpect(jsonPath("$.code").value("INVALID_JSON_SYNTAX"))
        .andExpect(jsonPath("$.path").value("/api/v1/json/format"))
        .andExpect(jsonPath("$.details[0].field").value("input"))
        .andExpect(jsonPath("$.details[0].line").exists())
        .andExpect(jsonPath("$.details[0].column").exists());
  }

  @Test
  void shouldReturnMinifiedJson() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\n  \\"name\\" : \\"ToolForge\\",\\n  \\"version\\" : 1\\n}"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").value("{\"name\":\"ToolForge\",\"version\":1}"));
  }

  @Test
  void shouldReturnBadRequestWhenMinifyInputIsBlank() throws Exception {
    String requestBody =
        """
        {
          "input": "   "
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void shouldReturnBadRequestWhenMinifyInputIsNull() throws Exception {
    String requestBody = "{}";

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void shouldReturnOkForValidJson() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\"name\\":\\"ToolForge\\"}"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.valid").value(true))
        .andExpect(jsonPath("$.message").value("Valid JSON"));
  }

  @Test
  void shouldReturnBadRequestForInvalidJsonWithLineAndColumn() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\n  \\"invalid\\": \\n}"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.valid").value(false))
        .andExpect(jsonPath("$.line").exists())
        .andExpect(jsonPath("$.column").exists())
        .andExpect(jsonPath("$.message").exists());
  }

  @Test
  void shouldReturnBadRequestWhenValidateInputIsBlank() throws Exception {
    String requestBody =
        """
        {
          "input": "   "
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void shouldReturnBadRequestWhenValidateInputIsNull() throws Exception {
    String requestBody = "{}";

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  // --- Empty String Input Cases ---

  @Test
  void shouldReturnBadRequestWhenFormatInputIsEmptyString() throws Exception {
    String requestBody = "{\"input\":\"\"}";

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.details[0].field").value("input"));
  }

  @Test
  void shouldReturnBadRequestWhenMinifyInputIsEmptyString() throws Exception {
    String requestBody = "{\"input\":\"\"}";

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.details[0].field").value("input"));
  }

  @Test
  void shouldReturnBadRequestWhenValidateInputIsEmptyString() throws Exception {
    String requestBody = "{\"input\":\"\"}";

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.details[0].field").value("input"));
  }

  // --- Syntax Error Cases (ApiErrorResponse) ---

  @Test
  void shouldReturnBadRequestInStandardErrorShapeWhenMinifyHasSyntaxError() throws Exception {
    String requestBody =
        """
        {
          "input": "{\\"missing_value\\": }"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.error").value("Bad Request"))
        .andExpect(jsonPath("$.code").value("INVALID_JSON_SYNTAX"))
        .andExpect(jsonPath("$.path").value("/api/v1/json/minify"))
        .andExpect(jsonPath("$.details[0].field").value("input"))
        .andExpect(jsonPath("$.details[0].line").exists())
        .andExpect(jsonPath("$.details[0].column").exists());
  }

  @Test
  void shouldReturnBadRequestWhenHttpRequestBodyItselfIsMalformedJson() throws Exception {
    String malformedHttpBody = "{\"input\": }";

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(malformedHttpBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.error").value("Bad Request"))
        .andExpect(jsonPath("$.code").value("INVALID_JSON_SYNTAX"));
  }

  // --- Large Valid JSON Under 1 MB Limit ---

  @Test
  void shouldSuccessfullyFormatLargeValidJsonUnderLimit() throws Exception {
    StringBuilder inner = new StringBuilder("{");
    for (int i = 0; i < 1500; i++) {
      if (i > 0) {
        inner.append(",");
      }
      inner.append("\\\"k_").append(i).append("\\\":\\\"val_").append(i).append("\\\"");
    }
    inner.append("}");

    String requestBody = "{\"input\":\"" + inner + "\",\"indent\":\"2\",\"sortKeys\":true}";

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").exists());
  }

  @Test
  void shouldSuccessfullyMinifyLargeValidJsonUnderLimit() throws Exception {
    StringBuilder inner = new StringBuilder("{\\n");
    for (int i = 0; i < 1500; i++) {
      if (i > 0) {
        inner.append(",\\n");
      }
      inner.append("  \\\"k_").append(i).append("\\\" : \\\"val_").append(i).append("\\\"");
    }
    inner.append("\\n}");

    String requestBody = "{\"input\":\"" + inner + "\"}";

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").exists());
  }

  @Test
  void shouldSuccessfullyValidateLargeValidJsonUnderLimit() throws Exception {
    StringBuilder inner = new StringBuilder("[");
    for (int i = 0; i < 1500; i++) {
      if (i > 0) {
        inner.append(",");
      }
      inner.append("{\\\"id\\\":").append(i).append("}");
    }
    inner.append("]");

    String requestBody = "{\"input\":\"" + inner + "\"}";

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.valid").value(true))
        .andExpect(jsonPath("$.message").value("Valid JSON"));
  }

  // --- Oversized Payloads Exceeding 1 MB Limit (413 Payload Too Large) ---

  @Test
  void shouldReturnPayloadTooLargeWhenFormatRequestExceedsSizeLimit() throws Exception {
    byte[] oversizedPayload = new byte[1024 * 1024 + 10]; // > 1 MB

    mockMvc
        .perform(
            post("/api/v1/json/format")
                .contentType(MediaType.APPLICATION_JSON)
                .content(oversizedPayload))
        .andExpect(status().isPayloadTooLarge())
        .andExpect(jsonPath("$.status").value(413))
        .andExpect(jsonPath("$.error").value("Payload Too Large"))
        .andExpect(jsonPath("$.code").value("PAYLOAD_TOO_LARGE"))
        .andExpect(jsonPath("$.path").value("/api/v1/json/format"));
  }

  @Test
  void shouldReturnPayloadTooLargeWhenMinifyRequestExceedsSizeLimit() throws Exception {
    byte[] oversizedPayload = new byte[1024 * 1024 + 10]; // > 1 MB

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(oversizedPayload))
        .andExpect(status().isPayloadTooLarge())
        .andExpect(jsonPath("$.status").value(413))
        .andExpect(jsonPath("$.error").value("Payload Too Large"))
        .andExpect(jsonPath("$.code").value("PAYLOAD_TOO_LARGE"))
        .andExpect(jsonPath("$.path").value("/api/v1/json/minify"));
  }

  @Test
  void shouldReturnPayloadTooLargeWhenValidateRequestExceedsSizeLimit() throws Exception {
    byte[] oversizedPayload = new byte[1024 * 1024 + 10]; // > 1 MB

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(oversizedPayload))
        .andExpect(status().isPayloadTooLarge())
        .andExpect(jsonPath("$.status").value(413))
        .andExpect(jsonPath("$.error").value("Payload Too Large"))
        .andExpect(jsonPath("$.code").value("PAYLOAD_TOO_LARGE"))
        .andExpect(jsonPath("$.path").value("/api/v1/json/validate"));
  }
}
