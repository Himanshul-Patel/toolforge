package dev.himanshul.toolforge.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.himanshul.toolforge.exception.GlobalExceptionHandler;
import dev.himanshul.toolforge.filter.RequestSizeLimitFilter;
import dev.himanshul.toolforge.service.DiffService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(DiffController.class)
@Import({DiffService.class, GlobalExceptionHandler.class, RequestSizeLimitFilter.class})
class DiffControllerTest {

  @Autowired private MockMvc mockMvc;

  @Test
  void shouldDiffTextSuccessfully() throws Exception {
    String requestBody =
        """
        {
          "left": "alpha\\nbeta\\ngamma",
          "right": "alpha\\nBETA\\ndelta",
          "ignoreWhitespace": false,
          "ignoreCase": false,
          "contextLines": 1
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/diff/text").contentType(MediaType.APPLICATION_JSON).content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.identical").value(false))
        .andExpect(jsonPath("$.summary.added").value(2))
        .andExpect(jsonPath("$.summary.removed").value(2))
        .andExpect(jsonPath("$.summary.unchanged").value(1))
        .andExpect(jsonPath("$.chunks[0].type").value("CHANGE"));
  }

  @Test
  void shouldRespectIgnoreCaseInTextDiffEndpoint() throws Exception {
    String requestBody =
        """
        {
          "left": "Hello\\nWorld",
          "right": "hello\\nworld",
          "ignoreCase": true
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/diff/text").contentType(MediaType.APPLICATION_JSON).content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.identical").value(true))
        .andExpect(jsonPath("$.summary.unchanged").value(2));
  }

  @Test
  void shouldReturnValidationErrorWhenTextDiffFieldsMissing() throws Exception {
    String requestBody =
        """
        {
          "left": "only left"
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/diff/text").contentType(MediaType.APPLICATION_JSON).content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.details[0].field").value("right"));
  }

  @Test
  void shouldDiffJsonStructurally() throws Exception {
    String requestBody =
        """
{
  "left": "{\\"user\\":{\\"address\\":{\\"city\\":\\"Mumbai\\"}},\\"a\\":1,\\"b\\":2}",
  "right": "{\\"b\\":2,\\"a\\":1,\\"user\\":{\\"address\\":{\\"city\\":\\"Pune\\",\\"pin\\":411001}}}"
}
""";

    mockMvc
        .perform(
            post("/api/v1/diff/json").contentType(MediaType.APPLICATION_JSON).content(requestBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.identical").value(false))
        .andExpect(jsonPath("$.summary.changed").value(1))
        .andExpect(jsonPath("$.summary.added").value(1))
        .andExpect(jsonPath("$.summary.removed").value(0))
        .andExpect(jsonPath("$.changes[0].path").value("$.user.address.city"))
        .andExpect(jsonPath("$.changes[0].type").value("CHANGED"))
        .andExpect(jsonPath("$.changes[1].path").value("$.user.address.pin"))
        .andExpect(jsonPath("$.changes[1].type").value("ADDED"));
  }

  @Test
  void shouldRespectIgnoreKeyOrderAndIgnoreWhitespaceFlagsInJsonDiffEndpoint() throws Exception {
    String keyOrderBody =
        """
        {
          "left": "{\\"a\\": 1, \\"b\\": 2}",
          "right": "{\\"b\\": 2, \\"a\\": 1}",
          "ignoreKeyOrder": false,
          "ignoreWhitespace": true
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/diff/json").contentType(MediaType.APPLICATION_JSON).content(keyOrderBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.identical").value(false))
        .andExpect(jsonPath("$.summary.changed").value(1))
        .andExpect(jsonPath("$.changes[0].path").value("$"));

    String whitespaceBody =
        """
        {
          "left": "{\\"a\\":1}",
          "right": "{\\n  \\"a\\": 1\\n}",
          "ignoreKeyOrder": true,
          "ignoreWhitespace": false
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/diff/json")
                .contentType(MediaType.APPLICATION_JSON)
                .content(whitespaceBody))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.identical").value(false))
        .andExpect(jsonPath("$.summary.changed").value(1))
        .andExpect(jsonPath("$.lineDiff.identical").value(false));
  }

  @Test
  void shouldReturnBadRequestWhenJsonDiffHasInvalidSyntax() throws Exception {
    String requestBody =
        """
        {
          "left": "{\\"valid\\": true}",
          "right": "{\\"broken\\": "
        }
        """;

    mockMvc
        .perform(
            post("/api/v1/diff/json").contentType(MediaType.APPLICATION_JSON).content(requestBody))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("INVALID_JSON_SYNTAX"))
        .andExpect(jsonPath("$.details[0].field").value("right"));
  }
}
