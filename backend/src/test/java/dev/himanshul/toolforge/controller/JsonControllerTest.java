package dev.himanshul.toolforge.controller;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.himanshul.toolforge.service.JsonService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(JsonController.class)
@Import(JsonService.class)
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
        .andExpect(status().isBadRequest());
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
        .andExpect(status().isBadRequest());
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
        .andExpect(status().isBadRequest());
  }

  @Test
  void shouldReturnBadRequestWhenMinifyInputIsNull() throws Exception {
    String requestBody = "{}";

    mockMvc
        .perform(
            post("/api/v1/json/minify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest());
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
        .andExpect(status().isBadRequest());
  }

  @Test
  void shouldReturnBadRequestWhenValidateInputIsNull() throws Exception {
    String requestBody = "{}";

    mockMvc
        .perform(
            post("/api/v1/json/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .content(requestBody))
        .andExpect(status().isBadRequest());
  }
}
