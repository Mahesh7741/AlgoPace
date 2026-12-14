package com.algopace.backend.security;

import java.io.IOException;
import java.util.List;

import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.algopace.backend.api.SupabaseUnavailableException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public class SupabaseAuthenticationFilter extends OncePerRequestFilter {
	private final SupabaseTokenVerifier tokenVerifier;

	public SupabaseAuthenticationFilter(SupabaseTokenVerifier tokenVerifier) {
		this.tokenVerifier = tokenVerifier;
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return "OPTIONS".equalsIgnoreCase(request.getMethod())
				|| "/api/v1/health".equals(request.getRequestURI());
	}

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain filterChain) throws ServletException, IOException {
		String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
		if (authorization != null && authorization.regionMatches(true, 0, "Bearer ", 0, 7)) {
			String token = authorization.substring(7).trim();
			if (!token.isEmpty()) {
				try {
					tokenVerifier.verify(token).ifPresent(principal -> {
						var authentication = new UsernamePasswordAuthenticationToken(principal, null, List.of());
						SecurityContextHolder.getContext().setAuthentication(authentication);
					});
				} catch (SupabaseUnavailableException exception) {
					response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
					response.setContentType("application/json");
					response.getWriter().write("{\"error\":\"Supabase Auth is temporarily unavailable.\"}");
					return;
				}
			}
		}
		filterChain.doFilter(request, response);
	}
}
