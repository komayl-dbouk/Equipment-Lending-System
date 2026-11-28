package edu.university.equipmentlending.shared.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;

/** Allowlisted SPA shell routes; API and unknown routes never fall through here. */
@Controller
final class StaffShellController {
    @RequestMapping(path = {"/", "/overview", "/signin", "/equipment", "/students", "/loans"},
            method = {RequestMethod.GET, RequestMethod.HEAD})
    String shell() { return "forward:/index.html"; }
}
