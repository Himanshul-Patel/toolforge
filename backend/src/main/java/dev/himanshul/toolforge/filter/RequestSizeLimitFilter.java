package dev.himanshul.toolforge.filter;

import dev.himanshul.toolforge.exception.PayloadTooLargeException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 50)
public class RequestSizeLimitFilter extends OncePerRequestFilter {

  private final long maxRequestSizeBytes;
  private final long maxBase64RequestSizeBytes;
  private final HandlerExceptionResolver resolver;

  public RequestSizeLimitFilter(long maxRequestSizeBytes, HandlerExceptionResolver resolver) {
    this(maxRequestSizeBytes, maxRequestSizeBytes, resolver);
  }

  @Autowired
  public RequestSizeLimitFilter(
      @Value("${app.limits.max-request-size:1048576}") long maxRequestSizeBytes,
      @Value("${app.limits.max-base64-request-size:8388608}") long maxBase64RequestSizeBytes,
      @Qualifier("handlerExceptionResolver") HandlerExceptionResolver resolver) {
    this.maxRequestSizeBytes = maxRequestSizeBytes;
    this.maxBase64RequestSizeBytes = maxBase64RequestSizeBytes;
    this.resolver = resolver;
  }

  private long resolveLimitForRequest(HttpServletRequest request) {
    String uri = request.getRequestURI();
    if (uri != null
        && (uri.endsWith("/api/v1/base64/image/encode")
            || uri.endsWith("/api/v1/base64/image/decode"))) {
      return maxBase64RequestSizeBytes;
    }
    return maxRequestSizeBytes;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {

    long limitBytes = resolveLimitForRequest(request);
    long contentLength = request.getContentLengthLong();
    if (contentLength <= 0) {
      String header = request.getHeader("Content-Length");
      if (header != null) {
        try {
          contentLength = Long.parseLong(header.trim());
        } catch (NumberFormatException ignored) {
          // Ignore invalid header format
        }
      }
    }
    if (contentLength > limitBytes) {
      PayloadTooLargeException ex = new PayloadTooLargeException(contentLength, limitBytes);
      if (resolver.resolveException(request, response, null, ex) == null) {
        throw ex;
      }
      return;
    }

    HttpServletRequest wrappedRequest =
        new HttpServletRequestWrapper(request) {
          private ServletInputStream inputStream;

          @Override
          public ServletInputStream getInputStream() throws IOException {
            if (inputStream == null) {
              inputStream =
                  new BoundedServletInputStream(
                      request.getInputStream(), limitBytes, request, response, resolver);
            }
            return inputStream;
          }
        };

    try {
      filterChain.doFilter(wrappedRequest, response);
    } catch (PayloadTooLargeException ex) {
      if (resolver.resolveException(request, response, null, ex) == null) {
        throw ex;
      }
    } catch (ServletException ex) {
      if (ex.getRootCause() instanceof PayloadTooLargeException payloadTooLargeEx) {
        if (resolver.resolveException(request, response, null, payloadTooLargeEx) == null) {
          throw ex;
        }
      } else if (ex.getCause() instanceof PayloadTooLargeException payloadTooLargeEx) {
        if (resolver.resolveException(request, response, null, payloadTooLargeEx) == null) {
          throw ex;
        }
      } else {
        throw ex;
      }
    }
  }

  private static class BoundedServletInputStream extends ServletInputStream {
    private final ServletInputStream originalStream;
    private final long maxBytes;
    private final HttpServletRequest request;
    private final HttpServletResponse response;
    private final HandlerExceptionResolver resolver;
    private long bytesRead = 0;

    BoundedServletInputStream(
        ServletInputStream originalStream,
        long maxBytes,
        HttpServletRequest request,
        HttpServletResponse response,
        HandlerExceptionResolver resolver) {
      this.originalStream = originalStream;
      this.maxBytes = maxBytes;
      this.request = request;
      this.response = response;
      this.resolver = resolver;
    }

    @Override
    public boolean isFinished() {
      return originalStream.isFinished();
    }

    @Override
    public boolean isReady() {
      return originalStream.isReady();
    }

    @Override
    public void setReadListener(ReadListener readListener) {
      originalStream.setReadListener(readListener);
    }

    @Override
    public int read() throws IOException {
      int b = originalStream.read();
      if (b != -1) {
        bytesRead++;
        checkSize();
      }
      return b;
    }

    @Override
    public int read(byte[] b, int off, int len) throws IOException {
      int count = originalStream.read(b, off, len);
      if (count != -1) {
        bytesRead += count;
        checkSize();
      }
      return count;
    }

    private void checkSize() {
      if (bytesRead > maxBytes) {
        throw new PayloadTooLargeException(bytesRead, maxBytes);
      }
    }
  }
}
