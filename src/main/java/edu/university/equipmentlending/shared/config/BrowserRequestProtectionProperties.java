package edu.university.equipmentlending.shared.config;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Explicit browser origin allowed to use the staff API during local SPA development. */
@Validated
@ConfigurationProperties("app.security.browser")
public record BrowserRequestProtectionProperties(@NotBlank String trustedOrigin) {
}
