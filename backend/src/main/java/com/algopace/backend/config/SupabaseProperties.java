package com.algopace.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotBlank;

@Validated
@ConfigurationProperties(prefix = "algopace.supabase")
public record SupabaseProperties(@NotBlank String url, @NotBlank String anonKey) {
}
