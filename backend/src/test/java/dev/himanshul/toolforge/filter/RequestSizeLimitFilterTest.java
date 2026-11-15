package dev.himanshul.toolforge.filter;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import dev.himanshul.toolforge.exception.PayloadTooLargeException;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.servlet.ModelAndView;

class RequestSizeLimitFilterTest {

  private static final long MAX_BYTES = 1024 * 1024; // 1 MB
  private HandlerExceptionResolver resolver;
  private FilterChain filterChain;
  private RequestSizeLimitFilter filter;

  @BeforeEach
  void setUp() {
    resolver = mock(HandlerExceptionResolver.class);
    filterChain = mock(FilterChain.class);
    filter = new RequestSizeLimitFilter(MAX_BYTES, resolver);
  }

  @Test
  void shouldAllowRequestsUnderLimit() throws Exception {
    MockHttpServletRequest request = new MockHttpServletRequest();
    request.setContent("{}".getBytes());
    MockHttpServletResponse response = new MockHttpServletResponse();

    assertDoesNotThrow(() -> filter.doFilter(request, response, filterChain));
    verify(filterChain).doFilter(any(), eq(response));
  }

  @Test
  void shouldRejectRequestsExceedingContentLengthLimit() throws Exception {
    MockHttpServletRequest request = new MockHttpServletRequest();
    request.addHeader("Content-Length", String.valueOf(MAX_BYTES + 100));
    MockHttpServletResponse response = new MockHttpServletResponse();

    when(resolver.resolveException(any(), any(), any(), any(PayloadTooLargeException.class)))
        .thenReturn(new ModelAndView());

    filter.doFilter(request, response, filterChain);

    verify(resolver)
        .resolveException(eq(request), eq(response), eq(null), any(PayloadTooLargeException.class));
  }

  @Test
  void shouldRejectStreamingRequestsExceedingLimit() throws Exception {
    MockHttpServletRequest request =
        new MockHttpServletRequest() {
          @Override
          public int getContentLength() {
            return -1;
          }

          @Override
          public long getContentLengthLong() {
            return -1L;
          }
        };
    byte[] oversized = new byte[(int) (MAX_BYTES + 10)];
    request.setContent(oversized);
    MockHttpServletResponse response = new MockHttpServletResponse();

    when(resolver.resolveException(any(), any(), any(), any(PayloadTooLargeException.class)))
        .thenReturn(new ModelAndView());

    // Reading the stream inside filterChain
    FilterChain readingChain =
        (req, res) -> {
          byte[] buffer = new byte[1024];
          while (req.getInputStream().read(buffer) != -1) {
            // consume stream to trigger limit
          }
        };

    filter.doFilter(request, response, readingChain);

    verify(resolver).resolveException(any(), any(), any(), any(PayloadTooLargeException.class));
  }
}
